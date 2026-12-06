// Beslintu status card: a see-through card on the desktop, top left of the
// main screen, with free disk space (and temperatures). Windows cover it like
// the wallpaper; it takes no clicks. All decisions live in card.js.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Card from './card.js';

Gio._promisify(Gio.File.prototype, 'load_contents_async');
Gio._promisify(Gio.File.prototype, 'query_filesystem_info_async');

const MARGIN = 24;          // px from the work area's corner
const BAR_WIDTH = 260;      // matches the card's width in stylesheet.css
const TICK = 5;             // s between checks for new mounts
const DISK_EVERY = 6;       // ticks between free-space refreshes (30 s)

async function readText(path, cancellable) {
    const [bytes] = await Gio.File.new_for_path(path).load_contents_async(cancellable);
    return new TextDecoder().decode(bytes);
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
            this._bar = new St.BoxLayout({style_class: 'bsc-bar'});
            this._fill = new St.Widget({style_class: 'bsc-fill'});
            this._bar.add_child(this._fill);
            this.actor.add_child(this._bar);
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
        this._card.add_child(this._disks);
        this._card.hide();   // until there is something to show
        Main.layoutManager._backgroundGroup.add_child(this._card);

        this._signals = [
            [global.display, global.display.connect('workareas-changed', () => this._place())],
            [Main.layoutManager, Main.layoutManager.connect('monitors-changed', () => this._place())],
        ];
        this._place();

        this._mounts = null;
        this._ticks = 0;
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
        this._card = this._disks = this._signals = this._cancel = this._timer = null;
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
        const cancel = this._cancel;
        try {
            const mounts = await readText('/proc/self/mounts', cancel);
            if (mounts !== this._mounts || this._ticks % DISK_EVERY === 0) {
                this._mounts = mounts;
                await this._refreshDisks(mounts, cancel);
            }
            this._ticks++;
        } catch (e) {
            if (!e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                console.warn(`Beslintu status card: ${e.message}`);
        }
    }

    async _refreshDisks(mounts, cancel) {
        const lines = [];
        for (const disk of Card.pickDisks(Card.parseMounts(mounts))) {
            try {
                const info = await Gio.File.new_for_path(disk.mountpoint).query_filesystem_info_async(
                    'filesystem::size,filesystem::free', GLib.PRIORITY_LOW, cancel);
                const line = Card.diskLine(disk,
                    info.get_attribute_uint64('filesystem::size'),
                    info.get_attribute_uint64('filesystem::free'));
                if (line)
                    lines.push(line);
            } catch (e) {
                if (e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                    throw e;
                // Unmounted meanwhile or unreadable: no line.
            }
        }
        if (cancel.is_cancelled())
            return;
        this._disks.destroy_all_children();
        for (const line of lines) {
            const row = new Row(true);
            row.set(line);
            this._disks.add_child(row.actor);
        }
        this._update();
    }

    _update() {
        this._card.visible = this._disks.get_n_children() > 0;
    }
}
