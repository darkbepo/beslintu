// Beslintu Keep Awake: a "Keep awake" button in the system menu (Quick
// Settings). While it is on, GNOME's session manager holds an idle
// inhibitor, so the screen doesn't dim or lock and the PC doesn't suspend by
// itself. Suspending by hand and closing a laptop's lid still work. It starts
// off at every login, and it keeps running on the lock screen
// (session-modes), so Super+L doesn't end it. GNOME still disables and
// re-enables it at a lock when an extension before it in the list has no
// lock-screen mode; the inhibitor is handed across that (keptCookie). If the
// shell goes away, the session manager drops the inhibitor by itself.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {QuickToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const BUS = 'org.gnome.SessionManager';
const PATH = '/org/gnome/SessionManager';
const INHIBIT_IDLE = 8;

// The inhibitor held over a disable at the lock screen, for the next enable.
let keptCookie = null;

const KeepAwakeToggle = GObject.registerClass(
class KeepAwakeToggle extends QuickToggle {
    _init(gicon) {
        super._init({
            title: 'Keep awake',
            subtitle: 'No sleep or screen lock',
            gicon,
            toggleMode: true,
        });
        this.add_style_class_name('beslintu-keep-awake');
    }
});

export default class KeepAwakeExtension extends Extension {
    enable() {
        const gicon = Gio.icon_new_for_string(`${this.path}/icons/keep-awake-symbolic.svg`);
        this._generation = (this._generation ?? 0) + 1;
        this._cookie = keptCookie;
        keptCookie = null;
        this._busy = false;
        this._indicator = new SystemIndicator();
        this._icon = this._indicator._addIndicator();
        this._icon.gicon = gicon;
        this._icon.add_style_class_name('beslintu-keep-awake-icon');
        this._toggle = new KeepAwakeToggle(gicon);
        this._toggle.checked = this._cookie !== null;
        this._toggle.connect('notify::checked', () => this._sync());
        this._indicator.quickSettingsItems.push(this._toggle);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
        this._sync();
    }

    disable() {
        this._generation++;
        if (Main.sessionMode.isLocked && this._cookie !== null) {
            keptCookie = this._cookie;
            this._cookie = null;
        } else {
            this._release();
        }
        this._indicator.quickSettingsItems.forEach(i => i.destroy());
        this._indicator.destroy();
        this._indicator = this._icon = this._toggle = null;
    }

    // Brings the inhibitor in line with the button. One call at a time; the
    // answer calls _sync again, so quick on-off-on clicks end up right.
    _sync() {
        if (!this._toggle)
            return;
        const want = this._toggle.checked;
        this._icon.visible = want;
        if (this._busy)
            return;
        if (want && this._cookie === null)
            this._inhibit();
        else if (!want && this._cookie !== null)
            this._release();
    }

    _inhibit() {
        const generation = this._generation;
        this._busy = true;
        Gio.DBus.session.call(BUS, PATH, BUS, 'Inhibit',
            new GLib.Variant('(susu)', ['beslintu-keep-awake', 0, 'Keep awake is on', INHIBIT_IDLE]),
            new GLib.VariantType('(u)'), Gio.DBusCallFlags.NONE, -1, null, (bus, res) => {
                let cookie;
                try {
                    [cookie] = bus.call_finish(res).deepUnpack();
                } catch (e) {
                    console.error(`Keep awake: ${e.message}`);
                    if (generation !== this._generation)
                        return;
                    this._busy = false;
                    this._toggle.checked = false;
                    Main.notify('Keep awake', "Couldn't keep the PC awake");
                    return;
                }
                if (generation !== this._generation) {
                    // Disabled (and maybe enabled again) while asking: this
                    // answer belongs to a button that is gone.
                    this._uninhibit(cookie);
                    return;
                }
                this._busy = false;
                this._cookie = cookie;
                this._sync();
            });
    }

    _release() {
        if (this._cookie === null)
            return;
        this._uninhibit(this._cookie);
        this._cookie = null;
    }

    _uninhibit(cookie) {
        Gio.DBus.session.call(BUS, PATH, BUS, 'Uninhibit', new GLib.Variant('(u)', [cookie]),
            null, Gio.DBusCallFlags.NONE, -1, null, (bus, res) => {
                try {
                    bus.call_finish(res);
                } catch (e) {
                    console.error(`Keep awake: ${e.message}`);
                    Main.notify('Keep awake', "Couldn't let the PC sleep again; it stays awake until you log out");
                }
            });
    }
}
