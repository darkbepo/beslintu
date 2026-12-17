// Beslintu: a spinner in the top bar while a Windows program is loading
// (spec 028). Some programs take minutes before they draw anything (an
// installer unpacking itself). run-windows writes one file per program it
// starts in $XDG_RUNTIME_DIR/beslintu-windows/starting/<pid>; the spinner
// shows until a window of that program's class appears (Wine's windows carry
// the .exe's name), the program ends, or ten minutes pass.
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import {Spinner} from 'resource:///org/gnome/shell/ui/animation.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as S from './starting.js';

const TICK_S = 5;

export default class WindowsStarting extends Extension {
    enable() {
        this._dirPath = GLib.build_filenamev([GLib.get_user_runtime_dir(), 'beslintu-windows', 'starting']);
        GLib.mkdir_with_parents(this._dirPath, 0o700);
        this._entries = [];
        this._seen = new Set();
        this._watched = new Map();

        this._button = new PanelMenu.Button(0.0, 'Windows program starting', true);
        const box = new St.BoxLayout({style_class: 'panel-status-menu-box'});
        this._spinner = new Spinner(16, {animate: true, hideOnStop: true});
        this._label = new St.Label({style_class: 'windows-starting-label', y_align: Clutter.ActorAlign.CENTER});
        box.add_child(this._spinner);
        box.add_child(this._label);
        this._button.add_child(box);
        this._button.visible = false;
        Main.panel.addToStatusArea(this.uuid, this._button, 0, 'right');

        this._monitor = Gio.File.new_for_path(this._dirPath).monitor_directory(Gio.FileMonitorFlags.NONE, null);
        this._monitor.connect('changed', () => this._scan());
        this._created = global.display.connect('window-created', (_d, w) => this._watch(w));
        this._tick = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, TICK_S, () => {
            this._scan();
            return GLib.SOURCE_CONTINUE;
        });
        this._scan();
    }

    disable() {
        GLib.source_remove(this._tick);
        global.display.disconnect(this._created);
        for (const [w, ids] of this._watched)
            ids.forEach(id => w.disconnect(id));
        this._watched.clear();
        this._monitor.cancel();
        this._spinner.stop();
        this._button.destroy();
        this._monitor = this._button = this._spinner = this._label = null;
        this._entries = [];
        this._seen.clear();
    }

    // A new window: check its class now and when it gets one.
    _watch(w) {
        if (this._check(w) || this._watched.has(w))
            return;
        const ids = [
            w.connect('notify::wm-class', () => {
                if (this._check(w))
                    this._unwatch(w);
            }),
            w.connect('unmanaged', () => this._unwatch(w)),
        ];
        this._watched.set(w, ids);
    }

    _unwatch(w) {
        (this._watched.get(w) ?? []).forEach(id => w.disconnect(id));
        this._watched.delete(w);
    }

    _check(w) {
        const cls = w.get_wm_class();
        let hit = false;
        for (const e of this._entries) {
            if (!this._seen.has(e.pid) && S.matches(e, cls)) {
                this._seen.add(e.pid);
                this._forget(e.pid);
                hit = true;
            }
        }
        if (hit)
            this._show();
        return hit;
    }

    _forget(pid) {
        try {
            Gio.File.new_for_path(GLib.build_filenamev([this._dirPath, String(pid)])).delete(null);
        } catch {
            // run-windows removes it too when the program ends
        }
    }

    _scan() {
        const entries = [];
        let names = [];
        try {
            const en = Gio.File.new_for_path(this._dirPath).enumerate_children('standard::name', 0, null);
            for (let info; (info = en.next_file(null));)
                names.push(info.get_name());
        } catch {
            names = [];
        }
        for (const n of names) {
            let e = null;
            try {
                const [, bytes] = GLib.file_get_contents(GLib.build_filenamev([this._dirPath, n]));
                e = S.parse(new TextDecoder().decode(bytes));
            } catch {
                continue;
            }
            if (!e || !GLib.file_test(`/proc/${e.pid}`, GLib.FileTest.EXISTS)) {
                if (e)
                    this._forget(e.pid);
                continue;
            }
            entries.push(e);
        }
        const fresh = entries.filter(e => !this._entries.some(o => o.pid === e.pid));
        this._entries = entries;
        // A program whose window is already up (started again) needs no spinner.
        if (fresh.length)
            global.get_window_actors().forEach(a => this._check(a.meta_window));
        this._show();
    }

    _show() {
        if (!this._button)
            return;
        const list = S.waiting(this._entries, this._seen, Date.now() / 1000);
        const text = S.label(list);
        this._button.visible = Boolean(text);
        this._label.text = text ?? '';
        if (text)
            this._spinner.play();
        else
            this._spinner.stop();
    }
}
