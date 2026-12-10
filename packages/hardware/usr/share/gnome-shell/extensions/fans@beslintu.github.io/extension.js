// Beslintu Fans menu (beslintu-hardware, spec 013): a "Fans" toggle in the
// system menu (Quick Settings, top right) showing the active fan mode; its
// menu switches Quiet / Balanced / Performance with one click through the
// fan helper, and offers "Control case fans too…" on boards that need an
// extra driver. Hidden while the helper isn't ready.
//
// The helper writes /run/beslintu-fans/status.json; this extension only
// reads it (when the menu opens and every 10 s) and runs
// `pkexec /usr/lib/beslintu/hardware/fans set <mode>` (a polkit rule lets
// the active local user do that without a password). What to show lives in
// fans.js, tested with gjs. BESLINTU_FANS_STATUS, BESLINTU_FANS_CMD and
// BESLINTU_CASE_FANS_CMD replace the path and commands in tests only.
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {QuickMenuToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Fans from './fans.js';

Gio._promisify(Gio.File.prototype, 'load_contents_async');
Gio._promisify(Gio.Subprocess.prototype, 'wait_async');

const POLL = 10;   // s between status reads while the shell runs

const isCancel = e => e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED);

async function readOpt(path, cancel) {
    try {
        const [bytes] = await Gio.File.new_for_path(path).load_contents_async(cancel);
        return new TextDecoder().decode(bytes);
    } catch (e) {
        if (isCancel(e))
            throw e;
        return null;
    }
}

const FansToggle = GObject.registerClass(
class FansToggle extends QuickMenuToggle {
    _init(gicon) {
        super._init({title: 'Fans', gicon, toggleMode: false, visible: false});
        this.add_style_class_name('beslintu-fans');
        this._gicon = gicon;
        // There is no "off": the body opens the menu like the arrow does.
        this.connect('clicked', () => this.menu.open());
        this.menu.setHeader(gicon, 'Fans');
        this._shown = null;
    }

    // Draws a menu model from fans.js; onMode(mode) / onCaseFans() on click.
    show(model, onMode, onCaseFans) {
        this.visible = model.visible;
        this.subtitle = model.subtitle;
        this.checked = model.checked;
        this.menu.setHeader(this._gicon, model.title, model.subtitle);
        const key = JSON.stringify([model.items, model.caseFans]);
        if (key === this._shown)
            return;
        this._shown = key;
        this.menu.removeAll();
        for (const item of model.items) {
            const mi = new PopupMenu.PopupMenuItem(item.label);
            mi.setOrnament(item.active ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
            mi.connect('activate', () => onMode(item.mode));
            this.menu.addMenuItem(mi);
        }
        if (model.caseFans) {
            if (model.items.length)
                this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
            this.menu.addAction(Fans.CASE_FANS_LABEL, () => onCaseFans());
        }
    }
});

const FansIndicator = GObject.registerClass(
class FansIndicator extends SystemIndicator {
    _init(toggle) {
        super._init();
        this.quickSettingsItems.push(toggle);
    }
});

export default class FansExtension extends Extension {
    enable() {
        this._statusPath = Fans.statusPath(GLib.getenv('BESLINTU_FANS_STATUS'));
        this._cancel = new Gio.Cancellable();
        const gicon = Gio.icon_new_for_string(`${this.path}/icons/fan-symbolic.svg`);
        this._toggle = new FansToggle(gicon);
        this._indicator = new FansIndicator(this._toggle);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
        this._qsMenu = Main.panel.statusArea.quickSettings.menu;
        this._signals = [
            [this._qsMenu, this._qsMenu.connect('open-state-changed', (_m, open) => open && this._refresh())],
            [this._toggle.menu, this._toggle.menu.connect('open-state-changed', (_m, open) => open && this._refresh())],
        ];
        this._refresh();
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, POLL, () => {
            this._refresh();
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        GLib.source_remove(this._timer);
        this._cancel.cancel();
        for (const [obj, id] of this._signals)
            obj.disconnect(id);
        this._indicator.quickSettingsItems.forEach(i => i.destroy());
        this._indicator.destroy();
        this._toggle = this._indicator = this._signals = this._qsMenu = null;
        this._cancel = this._timer = null;
    }

    async _refresh() {
        const cancel = this._cancel;
        try {
            const status = Fans.parseStatus(await readOpt(this._statusPath, cancel));
            if (cancel.is_cancelled())
                return;
            this._toggle.show(Fans.menuModel(status), m => this._switch(m), () => this._caseFans());
        } catch (e) {
            if (!isCancel(e))
                console.warn(`Beslintu Fans: ${e.message}`);
        }
    }

    async _switch(mode) {
        const argv = Fans.switchCommand(mode, GLib.getenv('BESLINTU_FANS_CMD'));
        if (!argv)
            return;
        const cancel = this._cancel;
        try {
            const proc = Gio.Subprocess.new(argv, Gio.SubprocessFlags.NONE);
            await proc.wait_async(cancel);
            // 126: the password prompt was dismissed; nothing to report.
            if (!proc.get_successful() && proc.get_exit_status() !== 126)
                Main.notifyError('Could not switch the fans', `${Fans.LABELS[mode]} could not be set.`);
        } catch (e) {
            if (isCancel(e))
                return;
            Main.notifyError('Could not switch the fans', e.message);
        }
        this._refresh();
    }

    _caseFans() {
        try {
            Gio.Subprocess.new(Fans.caseFansCommand(GLib.getenv('BESLINTU_CASE_FANS_CMD')),
                Gio.SubprocessFlags.NONE);
        } catch (e) {
            Main.notifyError('Could not start the case fan setup', e.message);
        }
    }
}
