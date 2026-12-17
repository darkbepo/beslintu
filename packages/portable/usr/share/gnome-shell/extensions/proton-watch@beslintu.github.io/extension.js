// Beslintu Proton watch (dev disk only, spec 026): a top-bar item that says
// when a newer GE-Proton is worth rebuilding Beslintu's Wayland fix for.
// /usr/lib/beslintu/proton-watch does the checking and prints JSON; this
// runs it a minute after login and every 6 hours, and shows its answer:
// no dot (up to date), amber (3+ releases behind), red (the Wayland driver,
// GE's Wayland patches or the Proton base changed), grey (couldn't check).
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

Gio._promisify(Gio.Subprocess.prototype, 'communicate_utf8_async');

const CHECKER = '/usr/lib/beslintu/proton-watch';
const FIRST_CHECK = 60;          // s after login
const CHECK_EVERY = 6 * 3600;    // s
const SHOWN_RELEASES = 6;
const TITLES = {
    ok: 'Proton fix is up to date',
    amber: 'Proton: worth a look',
    red: 'Proton: rebuild the Wayland fix',
    unknown: "Proton: couldn't check",
};

export default class ProtonWatch extends Extension {
    enable() {
        this._button = new PanelMenu.Button(0.0, 'Proton watch');
        // The dot sits on the icon's top-right corner, so the icon stays centred.
        const box = new St.Widget({layout_manager: new Clutter.BinLayout(), x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        box.add_child(new St.Icon({icon_name: 'applications-games-symbolic', style_class: 'system-status-icon',
            x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER}));
        this._dot = new St.Label({text: '●', style_class: 'proton-watch-dot unknown',
            x_align: Clutter.ActorAlign.END, y_align: Clutter.ActorAlign.START, translation_x: 6, translation_y: -4});
        box.add_child(this._dot);
        this._button.add_child(box);
        Main.panel.addToStatusArea(this.uuid, this._button);
        this._cancel = new Gio.Cancellable();
        this._show({level: 'unknown', error: 'Not checked yet'});
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, FIRST_CHECK, () => {
            this._check();
            this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, CHECK_EVERY, () => {
                this._check();
                return GLib.SOURCE_CONTINUE;
            });
            return GLib.SOURCE_REMOVE;
        });
    }

    disable() {
        this._cancel?.cancel();
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = null;
        this._button?.destroy();
        this._button = this._dot = this._cancel = null;
    }

    async _check() {
        if (this._busy)
            return;
        this._busy = true;
        try {
            const proc = Gio.Subprocess.new([CHECKER], Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
            const [out] = await proc.communicate_utf8_async(null, this._cancel);
            this._show(JSON.parse(out));
        } catch (e) {
            if (!e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                this._show({level: 'unknown', error: `Couldn't check: ${e.message}`});
        } finally {
            this._busy = false;
        }
    }

    _show(r) {
        if (!this._button)
            return;
        const level = TITLES[r.level] ? r.level : 'unknown';
        this._dot.style_class = `proton-watch-dot ${level}`;
        const menu = this._button.menu;
        menu.removeAll();
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem(TITLES[level]));
        const line = text => {
            const item = new PopupMenu.PopupMenuItem(text, {reactive: false});
            item.label.clutter_text.line_wrap = true;
            menu.addMenuItem(item);
        };
        if (r.pinned)
            line(`Pinned: ${r.pinned}` + (r.newest && r.newest !== r.pinned ? `  ·  newest: ${r.newest} (${r.behind} behind)` : ''));
        for (const reason of r.reasons ?? [])
            line(`• ${reason}`);
        if (r.error)
            line(r.error);
        const rels = (r.releases ?? []).slice(0, SHOWN_RELEASES);
        if (rels.length) {
            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem('Newer releases'));
            for (const rel of rels) {
                const item = new PopupMenu.PopupBaseMenuItem();
                const box = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL, x_expand: true});
                box.add_child(new St.Label({text: `${rel.tag}  ·  ${rel.date}`}));
                const notes = new St.Label({text: rel.notes.slice(0, 140), style_class: 'proton-watch-notes'});
                notes.clutter_text.line_wrap = true;
                box.add_child(notes);
                item.add_child(box);
                item.connect('activate', () => Gio.AppInfo.launch_default_for_uri(rel.url, null));
                menu.addMenuItem(item);
            }
            const rebuild = new PopupMenu.PopupMenuItem(`Copy rebuild command for ${rels[0].tag}`);
            rebuild.connect('activate', () => St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD,
                `scripts/build-proton-fix ${rels[0].tag}`));
            menu.addMenuItem(rebuild);
        }
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem(r.checked ? `Checked ${r.checked.replace('T', ' ')}` : ''));
        const now = new PopupMenu.PopupMenuItem('Check now');
        now.connect('activate', () => this._check());
        menu.addMenuItem(now);
    }
}
