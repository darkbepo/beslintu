// Beslintu status card: a see-through card on the desktop, top left of the
// main screen, with free disk space and temperatures. Windows cover it like
// the wallpaper; it takes no clicks. All decisions live in card.js; this file
// only reads files, calls card.js and draws.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Card from './card.js';

Gio._promisify(Gio.File.prototype, 'load_contents_async');
Gio._promisify(Gio.File.prototype, 'query_filesystem_info_async');
Gio._promisify(Gio.File.prototype, 'query_info_async');
Gio._promisify(Gio.File.prototype, 'enumerate_children_async');
Gio._promisify(Gio.FileEnumerator.prototype, 'next_files_async');

const MARGIN = 24;          // px from the work area's corner
const BAR_WIDTH = 260;      // matches the card's width in stylesheet.css
const TICK = 5;             // s between temperature readings and mount checks
const DISK_EVERY = 6;       // ticks between free-space refreshes (30 s)
const HWMON = '/sys/class/hwmon';

const isCancel = e => e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED);

async function readText(path, cancel) {
    const [bytes] = await Gio.File.new_for_path(path).load_contents_async(cancel);
    return new TextDecoder().decode(bytes);
}

// A small sysfs file, trimmed; null if it is missing or unreadable.
async function readOpt(path, cancel) {
    try {
        return (await readText(path, cancel)).trim();
    } catch (e) {
        if (isCancel(e))
            throw e;
        return null;
    }
}

async function linkTarget(path, cancel) {
    const info = await Gio.File.new_for_path(path).query_info_async('standard::symlink-target',
        Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, GLib.PRIORITY_LOW, cancel);
    return info.get_symlink_target();
}

async function listDir(path, cancel) {
    const en = await Gio.File.new_for_path(path).enumerate_children_async('standard::name',
        Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, GLib.PRIORITY_LOW, cancel);
    const names = [];
    for (;;) {
        const infos = await en.next_files_async(64, GLib.PRIORITY_LOW, cancel);
        if (!infos.length)
            break;
        names.push(...infos.map(i => i.get_name()));
    }
    en.close(null);
    return names;
}

const milli = v => v === null || v === '' || isNaN(Number(v)) ? null : Number(v) / 1000;

// Every /sys/class/hwmon chip in the shape card.js expects.
async function readChips(cancel) {
    const chips = [];
    for (const id of (await listDir(HWMON, cancel)).sort()) {
        const dir = `${HWMON}/${id}`;
        try {
            const device = Card.hwmonDevice(Card.resolveLink(HWMON, await linkTarget(dir, cancel)));
            const name = await readOpt(`${dir}/name`, cancel);
            const temps = [];
            for (const f of await listDir(dir, cancel)) {
                const m = /^temp(\d+)_input$/.exec(f);
                if (!m)
                    continue;
                const n = Number(m[1]);
                temps.push({n, label: await readOpt(`${dir}/temp${n}_label`, cancel),
                    max: milli(await readOpt(`${dir}/temp${n}_max`, cancel)),
                    crit: milli(await readOpt(`${dir}/temp${n}_crit`, cancel))});
            }
            temps.sort((a, b) => a.n - b.n);
            chips.push({id, name, device, temps});
        } catch (e) {
            if (isCancel(e))
                throw e;
        }
    }
    return chips;
}

// The sysfs path of the block device that holds /, or null.
async function rootBlock(mounts, cancel) {
    const root = mounts.find(m => m.mountpoint === '/');
    const dev = root?.device.match(/^\/dev\/([^/]+)$/)?.[1];
    if (!dev)
        return null;
    try {
        return Card.resolveLink('/sys/class/block', await linkTarget(`/sys/class/block/${dev}`, cancel));
    } catch (e) {
        if (isCancel(e))
            throw e;
        return null;
    }
}

class Row {
    constructor(withBar) {
        this.actor = new St.BoxLayout({style_class: 'bsc-row', vertical: true});
        const head = new St.BoxLayout({style_class: 'bsc-head'});
        this._name = new St.Label({style_class: 'bsc-name'});
        this._value = new St.Label({style_class: 'bsc-value', x_expand: true,
            x_align: Clutter.ActorAlign.END});
        head.add_child(this._name);
        head.add_child(this._value);
        this.actor.add_child(head);
        if (withBar) {
            const bar = new St.BoxLayout({style_class: 'bsc-bar'});
            this._fill = new St.Widget({style_class: 'bsc-fill'});
            bar.add_child(this._fill);
            this.actor.add_child(bar);
        }
    }

    set({name, text, used, level}) {
        this._name.text = name;
        this._value.text = text;
        if (this._fill)
            this._fill.style = `width: ${Math.round(BAR_WIDTH * used)}px;`;
        for (const l of ['amber', 'red'])
            l === level ? this.actor.add_style_class_name(l) : this.actor.remove_style_class_name(l);
    }
}

export default class StatusCardExtension extends Extension {
    enable() {
        this._cancel = new Gio.Cancellable();
        this._card = new St.BoxLayout({style_class: 'beslintu-status-card', vertical: true,
            reactive: false});
        this._disks = new St.BoxLayout({vertical: true, style: 'spacing: 8px;'});
        this._temps = new St.BoxLayout({vertical: true, style: 'spacing: 4px;'});
        this._card.add_child(this._disks);
        this._card.add_child(this._temps);
        this._card.hide();   // until there is something to show
        Main.layoutManager._backgroundGroup.add_child(this._card);

        this._signals = [
            [global.display, global.display.connect('workareas-changed', () => this._place())],
            [Main.layoutManager, Main.layoutManager.connect('monitors-changed', () => this._place())],
        ];
        this._place();

        this._mounts = null;
        this._sensors = [];
        this._tempRows = [];
        this._ticks = 0;
        this._busy = false;
        this._refresh();
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, TICK, () => {
            this._refresh();
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        GLib.source_remove(this._timer);
        this._cancel.cancel();
        for (const [obj, id] of this._signals)
            obj.disconnect(id);
        this._card.destroy();
        this._card = this._disks = this._temps = this._signals = this._cancel = this._timer = null;
        this._sensors = this._tempRows = [];
    }

    _place() {
        const lm = Main.layoutManager;
        if (lm.primaryIndex < 0)
            return;
        const area = lm.getWorkAreaForMonitor(lm.primaryIndex);
        const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        this._card.set_position(area.x + MARGIN * scale, area.y + MARGIN * scale);
    }

    async _refresh() {
        if (this._busy)   // a slow disk is still answering; skip this tick
            return;
        this._busy = true;
        const cancel = this._cancel;
        try {
            const text = await readText('/proc/self/mounts', cancel);
            if (text !== this._mounts) {
                // New or removed mounts: new disk lines, and / may sit elsewhere.
                this._mounts = text;
                const mounts = Card.parseMounts(text);
                await this._refreshDisks(mounts, cancel);
                await this._findSensors(mounts, cancel);
            } else if (this._ticks % DISK_EVERY === 0) {
                await this._refreshDisks(Card.parseMounts(text), cancel);
            }
            await this._readTemps(cancel);
            this._ticks++;
        } catch (e) {
            if (!isCancel(e))
                console.warn(`Beslintu status card: ${e.message}`);
        } finally {
            this._busy = false;
        }
    }

    async _refreshDisks(mounts, cancel) {
        const lines = [];
        for (const disk of Card.pickDisks(mounts)) {
            try {
                const info = await Gio.File.new_for_path(disk.mountpoint).query_filesystem_info_async(
                    'filesystem::size,filesystem::free', GLib.PRIORITY_LOW, cancel);
                const line = Card.diskLine(disk,
                    info.get_attribute_uint64('filesystem::size'),
                    info.get_attribute_uint64('filesystem::free'));
                if (line)
                    lines.push(line);
            } catch (e) {
                if (isCancel(e))
                    throw e;
                // Unmounted meanwhile or unreadable: no line.
            }
        }
        this._disks.destroy_all_children();
        for (const line of lines) {
            const row = new Row(true);
            row.set(line);
            this._disks.add_child(row.actor);
        }
        this._update();
    }

    async _findSensors(mounts, cancel) {
        this._sensors = Card.pickSensors(await readChips(cancel), await rootBlock(mounts, cancel));
        this._temps.destroy_all_children();
        this._tempRows = this._sensors.map(() => new Row(false));
        for (const row of this._tempRows) {
            row.actor.hide();   // until it has a reading
            this._temps.add_child(row.actor);
        }
    }

    async _readTemps(cancel) {
        for (const [i, s] of this._sensors.entries()) {
            const line = Card.tempLine(s, milli(await readOpt(`${HWMON}/${s.chip}/temp${s.n}_input`, cancel)));
            const row = this._tempRows[i];
            if (line)
                row.set(line);
            row.actor.visible = !!line;
        }
        this._update();
    }

    _update() {
        this._temps.visible = this._tempRows.some(r => r.actor.visible);
        this._card.visible = this._disks.get_n_children() > 0 || this._temps.visible;
    }
}
