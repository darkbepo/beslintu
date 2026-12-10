// Beslintu status card: a see-through card on the desktop, top left of the
// main screen, with free disk space, temperatures, power use and updates.
// Windows cover it like the wallpaper; it takes no clicks. All decisions live
// in card.js; this file only reads files, calls card.js and draws.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';
import St from 'gi://St';
import Pango from 'gi://Pango';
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
// From beslintu-power (spec 012); the variable is for tests only.
const POWER_FILE = GLib.getenv('BESLINTU_POWER_FILE') ?? '/run/beslintu-power/power';
// Version, and when the PC last updated: the automatic updater's last run or
// Beslintu's own last update, whichever is newer. BESLINTU_ROOT: tests only.
const ROOT = GLib.getenv('BESLINTU_ROOT') ?? '';
const VERSION_FILE = `${ROOT}/usr/lib/beslintu/version`;
const UPDATE_STAMPS = [`${ROOT}/var/lib/apt/periodic/upgrade-stamp`, VERSION_FILE];
const UPDATE_EVERY = 60;    // ticks between update-line refreshes (5 min)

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
            const name = await readOpt(`${dir}/name`, cancel);
            const temps = [];
            for (const f of await listDir(dir, cancel)) {
                const m = /^temp(\d+)_input$/.exec(f);
                if (!m)
                    continue;
                const n = Number(m[1]);
                temps.push({n, label: await readOpt(`${dir}/temp${n}_label`, cancel)});
            }
            temps.sort((a, b) => a.n - b.n);
            chips.push({id, name, temps});
        } catch (e) {
            if (isCancel(e))
                throw e;
        }
    }
    return chips;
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

// CPU and GPU temperatures side by side on one line.
class TempLine {
    constructor(sensors) {
        this.actor = new St.BoxLayout({style_class: 'bsc-row bsc-temps'});
        this._items = sensors.map((s, i) => {
            const item = new St.BoxLayout({style_class: 'bsc-temp', x_expand: i < sensors.length - 1});
            const value = new St.Label({style_class: 'bsc-value'});
            item.add_child(new St.Label({style_class: 'bsc-name', text: s.name}));
            item.add_child(value);
            this.actor.add_child(item);
            return {item, value};
        });
    }

    // readings[i] is a tempReading result or null (no reading: hidden).
    set(readings) {
        readings.forEach((r, i) => {
            const {item, value} = this._items[i];
            item.visible = !!r;
            if (!r)
                return;
            value.text = r.text;
            for (const l of ['amber', 'red'])
                l === r.level ? item.add_style_class_name(l) : item.remove_style_class_name(l);
        });
        this.actor.visible = readings.some(r => r);
    }
}

// Modified time of a file in seconds, or null.
async function mtime(path, cancel) {
    try {
        const info = await Gio.File.new_for_path(path).query_info_async('time::modified',
            Gio.FileQueryInfoFlags.NONE, GLib.PRIORITY_LOW, cancel);
        return info.get_attribute_uint64('time::modified');
    } catch (e) {
        if (isCancel(e))
            throw e;
        return null;
    }
}

// Power use on one line: the total right after the name, the measured parts
// small on the right.
class PowerRow {
    constructor() {
        this.actor = new St.BoxLayout({style_class: 'bsc-row bsc-power'});
        this._name = new St.Label({style_class: 'bsc-name', y_align: Clutter.ActorAlign.CENTER});
        this._watts = new St.Label({style_class: 'bsc-watts', y_align: Clutter.ActorAlign.CENTER});
        this._parts = new St.Label({style_class: 'bsc-parts', x_expand: true,
            x_align: Clutter.ActorAlign.END, y_align: Clutter.ActorAlign.CENTER});
        this._parts.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        for (const a of [this._name, this._watts, this._parts])
            this.actor.add_child(a);
    }

    set(reading) {
        this.actor.visible = !!reading;
        if (!reading)
            return;
        this._name.text = reading.name;
        this._watts.text = reading.text;
        this._parts.text = reading.parts;
    }
}

export default class StatusCardExtension extends Extension {
    enable() {
        this._cancel = new Gio.Cancellable();
        this._card = new St.BoxLayout({style_class: 'beslintu-status-card', vertical: true,
            reactive: false});
        this._disks = new St.BoxLayout({vertical: true, style: 'spacing: 8px;'});
        this._temps = new St.BoxLayout({vertical: true});
        this._card.add_child(this._disks);
        this._card.add_child(this._temps);
        this._power = new PowerRow();
        this._power.actor.hide();
        this._card.add_child(this._power.actor);
        this._updates = new St.Label({style_class: 'bsc-updates'});
        this._updates.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        this._updates.hide();
        this._card.add_child(this._updates);
        this._card.hide();   // until there is something to show
        Main.layoutManager._backgroundGroup.add_child(this._card);

        this._signals = [
            [global.display, global.display.connect('workareas-changed', () => this._place())],
            [Main.layoutManager, Main.layoutManager.connect('monitors-changed', () => this._place())],
        ];
        this._place();

        this._mounts = null;
        this._sensors = [];
        this._tempLine = null;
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
        this._card = this._disks = this._temps = this._power = this._updates = this._signals = this._cancel = this._timer = null;
        this._sensors = [];
        this._tempLine = null;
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
                // New or removed mounts: new disk lines; sensors are looked up again too.
                this._mounts = text;
                const mounts = Card.parseMounts(text);
                await this._refreshDisks(mounts, cancel);
                await this._findSensors(cancel);
            } else if (this._ticks % DISK_EVERY === 0) {
                await this._refreshDisks(Card.parseMounts(text), cancel);
            }
            await this._readPower(cancel);
            await this._readTemps(cancel);
            if (this._ticks % UPDATE_EVERY === 0)
                await this._readUpdates(cancel);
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

    async _findSensors(cancel) {
        this._sensors = Card.pickSensors(await readChips(cancel));
        this._temps.destroy_all_children();
        this._tempLine = null;
        if (this._sensors.length) {
            this._tempLine = new TempLine(this._sensors);
            this._tempLine.actor.hide();   // until it has a reading
            this._temps.add_child(this._tempLine.actor);
        }
    }

    async _readTemps(cancel) {
        if (!this._tempLine)
            return;
        const readings = [];
        for (const s of this._sensors)
            readings.push(Card.tempReading(s, s.power
                ? Card.powerTemp(this._powerData, Math.floor(Date.now() / 1000))
                : milli(await readOpt(`${HWMON}/${s.chip}/temp${s.n}_input`, cancel))));
        this._tempLine.set(readings);
        this._update();
    }

    async _readPower(cancel) {
        const p = this._powerData = Card.parsePower(await readOpt(POWER_FILE, cancel));
        this._power.set(Card.powerReading(p, Math.floor(Date.now() / 1000)));
        this._update();
    }

    async _readUpdates(cancel) {
        const stamps = [];
        for (const p of UPDATE_STAMPS)
            stamps.push(await mtime(p, cancel));
        const line = Card.updateLine(await readOpt(VERSION_FILE, cancel), Card.lastUpdate(stamps),
            Math.floor(Date.now() / 1000));
        this._updates.visible = !!line;
        if (line) {
            this._updates.text = line.text;
            this._updates.style_class = `bsc-updates ${line.level}`;
        }
    }

    _update() {
        this._temps.visible = !!this._tempLine?.actor.visible;
        this._card.visible = this._disks.get_n_children() > 0 || this._temps.visible ||
            this._power.actor.visible;
    }
}
