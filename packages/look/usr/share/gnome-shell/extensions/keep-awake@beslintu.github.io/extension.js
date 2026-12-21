// Beslintu Keep Awake: a "Keep awake" button in the system menu (Quick
// Settings). While it is on, GNOME's session manager holds an idle
// inhibitor, so the screen doesn't dim or lock and the PC doesn't suspend by
// itself. Suspending by hand and closing a laptop's lid still work. It starts
// off at every login, and it keeps running on the lock screen
// (session-modes), so Super+L doesn't end it. If the shell goes away, the
// session manager drops the inhibitor by itself.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {QuickToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const BUS = 'org.gnome.SessionManager';
const PATH = '/org/gnome/SessionManager';
const INHIBIT_IDLE = 8;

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
        this._cookie = null;
        this._busy = false;
        this._indicator = new SystemIndicator();
        this._icon = this._indicator._addIndicator();
        this._icon.gicon = gicon;
        this._icon.add_style_class_name('beslintu-keep-awake-icon');
        this._toggle = new KeepAwakeToggle(gicon);
        this._toggle.connect('notify::checked', () => this._sync());
        this._indicator.quickSettingsItems.push(this._toggle);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
        this._sync();
    }

    disable() {
        this._release();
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
        this._busy = true;
        Gio.DBus.session.call(BUS, PATH, BUS, 'Inhibit',
            new GLib.Variant('(susu)', ['beslintu-keep-awake', 0, 'Keep awake is on', INHIBIT_IDLE]),
            new GLib.VariantType('(u)'), Gio.DBusCallFlags.NONE, -1, null, (bus, res) => {
                this._busy = false;
                try {
                    [this._cookie] = bus.call_finish(res).deepUnpack();
                } catch (e) {
                    console.error(`Keep awake: ${e.message}`);
                    if (!this._toggle) // disabled meanwhile: nothing to hold
                        return;
                    this._toggle.checked = false;
                    Main.notify('Keep awake', "Couldn't keep the PC awake");
                    return;
                }
                if (!this._toggle) // disabled while asking: let go at once
                    this._release();
                else
                    this._sync();
            });
    }

    _release() {
        if (this._cookie === null)
            return;
        const cookie = this._cookie;
        this._cookie = null;
        Gio.DBus.session.call(BUS, PATH, BUS, 'Uninhibit', new GLib.Variant('(u)', [cookie]),
            null, Gio.DBusCallFlags.NONE, -1, null, (bus, res) => {
                try {
                    bus.call_finish(res);
                } catch (e) {
                    console.error(`Keep awake: ${e.message}`);
                }
            });
    }
}
