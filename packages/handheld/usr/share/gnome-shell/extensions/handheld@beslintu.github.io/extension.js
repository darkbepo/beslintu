// Beslintu handheld (beslintu-handheld, spec 021): GNOME's own Power Mode
// menu (Quick Settings, top right) gains "Manual" (the performance profile
// with the user's power limit and fan curve, from the handheld helper) and
// "Settings…" (opens Ally Control Center). While Manual is on, it is the checked item, the
// toggle says Manual and the panel shows a speedometer. Choosing one of
// GNOME's modes (here, with the toggle's button or anywhere else) leaves it.
// Saved profiles (spec 027) are listed under Manual; choosing one runs
// `handheld profile use NAME` and the toggle shows its name.
//
// The helper writes /run/beslintu-handheld/status.json; this extension reads
// it (on change, when the menu opens and every 10 s) and runs `pkexec
// /usr/lib/beslintu/handheld/handheld manual on|off` (polkit lets the active
// local user do that without a password). What to show lives in menu.js,
// tested with gjs. BESLINTU_HANDHELD_STATUS, BESLINTU_HANDHELD_CMD and
// BESLINTU_HANDHELD_APP replace the path and commands in tests only.
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {QuickMenuToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as M from './menu.js';
import * as G from './game.js';

Gio._promisify(Gio.File.prototype, 'load_contents_async');
Gio._promisify(Gio.Subprocess.prototype, 'wait_async');

const POLL = 10;   // s between status reads while the shell runs
const POINTER_HOLD = 0.6;   // s a pointer speed lasts unless said again
const POINTER_IDLE = 2;     // s a still pointer stays shown over a game
const APP = 'org.beslintu.AllyControlCenter.desktop';

// `ally-control-center --toggle` (the Armoury Crate button) asks the shell
// first: Wayland lets only the shell bring a window forward over a game.
// The controller helper (spec 024) asks GameInFront at start and follows
// GameInFrontChanged: a game in front makes the Ally's pad a plain Xbox pad.
// It moves the pointer with PointerVelocity (points per second, x and y):
// the shell's own virtual pointer skips GNOME's mouse acceleration, which
// made the stick's speeds jump through a uinput mouse. A speed not said again
// within POINTER_HOLD stops, so a helper that dies can't leave it moving.
const IFACE = `<node><interface name="org.beslintu.Handheld">
  <method name="ToggleApp"/>
  <method name="PointerVelocity"><arg type="d" direction="in"/><arg type="d" direction="in"/></method>
  <method name="GameInFront"><arg type="b" direction="out"/></method>
  <signal name="GameInFrontChanged"><arg type="b"/></signal>
</interface></node>`;
const isCancel = e => e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED);

// Spec 024: the Controller tile. Lit while the Ally's controller works the
// desktop; a tap flips that, the menu picks Automatic, Desktop or Game
// (controller-mode, which the controller helper follows).
const ControllerToggle = GObject.registerClass(
class ControllerToggle extends QuickMenuToggle {
    _init(settings, gameInFront) {
        super._init({title: 'Controller', iconName: 'input-gaming-symbolic', toggleMode: false});
        this._settings = settings;
        this._gameInFront = gameInFront;
        this.menu.setHeader('input-gaming-symbolic', 'Controller');
        this._items = new Map();
        for (const [nick, label] of G.MODES) {
            const item = this.menu.addAction(label, () => settings.set_string('controller-mode', nick));
            this._items.set(nick, item);
        }
        this.connect('clicked', () => settings.set_string('controller-mode',
            G.tapSetting(settings.get_string('controller-mode'), this._gameInFront())));
        settings.connectObject('changed::controller-mode', () => this.sync(), this);
        this.sync();
    }

    sync() {
        const setting = this._settings.get_string('controller-mode');
        const game = this._gameInFront();
        this.checked = G.effective(setting, game) === 'desktop';
        this.subtitle = G.subtitle(setting, game);
        for (const [nick, item] of this._items)
            item.setOrnament(nick === setting ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
    }
});

export default class HandheldExtension extends Extension {
    // Quick Settings builds GNOME's toggles after some async imports, maybe
    // after this runs: wait for the Power Mode one (give up after 30 s).
    enable() {
        this._dbus = Gio.DBusExportedObject.wrapJSObject(IFACE, {
            ToggleApp: () => this._toggleApp(),
            GameInFront: () => this._game,
            PointerVelocity: (vx, vy) => this._pointerVelocity(vx, vy),
        });
        this._dbus.export(Gio.DBus.session, '/org/beslintu/Handheld');
        this._game = false;
        this._quickOverGames();
        this._focusId = global.display.connect('notify::focus-window', () => this._watchFocus());
        this._watchFocus();
        const src = Gio.SettingsSchemaSource.get_default();
        if (src?.lookup('org.beslintu.handheld', true)) {
            this._ctlToggle = new ControllerToggle(new Gio.Settings({schema_id: 'org.beslintu.handheld'}), () => this._game);
            this._ctlIndicator = new SystemIndicator();
            this._ctlIndicator.quickSettingsItems.push(this._ctlToggle);
            Main.panel.statusArea.quickSettings.addExternalIndicator(this._ctlIndicator);
        }
        let tries = 300;
        const find = () => Main.panel.statusArea.quickSettings._powerProfiles?._powerProfilesToggle;
        if (find()) {
            this._setup(find());
            return;
        }
        this._waitId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
            if (find()) {
                this._waitId = null;
                this._setup(find());
                return GLib.SOURCE_REMOVE;
            }
            if (--tries > 0)
                return GLib.SOURCE_CONTINUE;
            this._waitId = null;
            console.warn('Beslintu handheld: GNOME\'s Power Mode toggle not found');
            return GLib.SOURCE_REMOVE;
        });
    }

    _setup(toggle) {
        this._hideKeyboardLight();
        this._toggle = toggle;
        this._status = {available: false, manual: false};
        this._statusPath = M.statusPath(GLib.getenv('BESLINTU_HANDHELD_STATUS'));
        this._cancel = new Gio.Cancellable();
        this._leaving = false;

        // Manual and Settings…, right below GNOME's three modes.
        this._section = new PopupMenu.PopupMenuSection();
        this._manualItem = new PopupMenu.PopupImageMenuItem(M.MANUAL_LABEL, M.MANUAL_ICON);
        this._manualItem.connect('activate', () => this._manual(true));
        this._appItem = new PopupMenu.PopupMenuItem(M.APP_LABEL);
        this._appItem.connect('activate', () => this._openApp());
        this._section.addMenuItem(this._manualItem);
        // Saved profiles (spec 027), between Manual and Settings….
        this._profileSection = new PopupMenu.PopupMenuSection();
        this._profileNames = '';
        this._section.addMenuItem(this._profileSection);
        this._section.addMenuItem(this._appItem);
        this._section.actor.visible = false;
        this._toggle.menu.addMenuItem(this._section, 1);

        // GNOME rebuilds its items and redraws the toggle; redo ours after it,
        // and leave Manual when one of GNOME's modes is chosen.
        const ext = this;
        this._injections = new InjectionManager();
        this._injections.overrideMethod(this._toggle, '_sync', orig => function (...args) {
            orig.apply(this, args);
            ext._afterSync();
        });
        this._injections.overrideMethod(this._toggle, '_syncProfiles', orig => function (...args) {
            orig.apply(this, args);
            ext._hookItems();
        });
        this._hookItems();
        this._clickedId = this._toggle.connect('clicked', () => this._status.manual && this._manual(false));

        const qsMenu = Main.panel.statusArea.quickSettings.menu;
        this._signals = [
            [qsMenu, qsMenu.connect('open-state-changed', (_m, open) => open && this._refresh())],
            [this._toggle.menu, this._toggle.menu.connect('open-state-changed', (_m, open) => open && this._refresh())],
        ];
        try {
            this._monitor = Gio.File.new_for_path(this._statusPath).monitor_file(Gio.FileMonitorFlags.WATCH_MOVES, null);
            this._monitor.connect('changed', () => this._refresh());
        } catch (e) {
            this._monitor = null;
        }
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, POLL, () => {
            this._refresh();
            return GLib.SOURCE_CONTINUE;
        });
        this._refresh();
    }

    _pointerVelocity(vx, vy) {
        const ok = v => Number.isFinite(v) && Math.abs(v) <= 10000;
        this._speed = ok(vx) && ok(vy) ? [vx, vy] : [0, 0];
        this._speedAt = GLib.get_monotonic_time();
        if (this._moveId || !(this._speed[0] || this._speed[1]))
            return;
        this._pointer ??= Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
        let last = GLib.get_monotonic_time();
        this._moveId = GLib.timeout_add(GLib.PRIORITY_HIGH, 8, () => {
            const now = GLib.get_monotonic_time();
            const dt = Math.min(now - last, 50000) / 1e6;
            last = now;
            const [x, y] = this._speed;
            if (!(x || y) || now - this._speedAt > POINTER_HOLD * 1e6) {
                this._moveId = 0;
                return GLib.SOURCE_REMOVE;
            }
            this._pointer.notify_relative_motion(now, x * dt, y * dt);
            return GLib.SOURCE_CONTINUE;
        });
    }

    // GNOME's Quick Settings shortcut (the Command Center button) does nothing
    // while the top bar is hidden, as it is over a fullscreen game: show the
    // bar while the menu is open, then hide it again.
    _quickOverGames() {
        const ext = this;
        this._barForMenu = false;
        this._qsInjections = new InjectionManager();
        // GNOME hides the bar again whenever it checks for fullscreen windows;
        // keep it while our menu is open.
        this._qsInjections.overrideMethod(Main.layoutManager, '_updateActorVisibility', orig => function (actorData) {
            orig.call(this, actorData);
            if (ext._barForMenu && actorData.actor === this.panelBox)
                this.panelBox.visible = true;
        });
        this._qsInjections.overrideMethod(Main.panel, 'toggleQuickSettings', orig => function (...args) {
            const qs = this.statusArea.quickSettings;
            const box = Main.layoutManager.panelBox;
            if (!qs || qs.menu.isOpen || box.visible || !Main.sessionMode.hasWindows)
                return orig.apply(this, args);
            ext._barForMenu = true;
            box.show();
            orig.apply(this, args);
            const done = () => {
                ext._barForMenu = false;
                Main.layoutManager._updateVisibility();
            };
            if (!qs.menu.isOpen)
                return done();
            const id = qs.menu.connect('open-state-changed', (_m, open) => {
                if (open)
                    return;
                qs.menu.disconnect(id);
                done();
            });
            return undefined;
        });
    }

    // Over a game the pointer hides once it has been still for a moment (a
    // game that shows its own cursor would leave it in a corner); it is back
    // as soon as it moves, and whenever no game is in front.
    _syncPointer() {
        if (!this._game) {
            if (this._idleId)
                GLib.source_remove(this._idleId);
            this._idleId = 0;
            this._hidePointer(false);
            return;
        }
        if (this._idleId)
            return;
        let [lx, ly] = global.get_pointer();
        let still = GLib.get_monotonic_time();
        this._idleId = GLib.timeout_add(GLib.PRIORITY_LOW, 250, () => {
            const [x, y] = global.get_pointer();
            const now = GLib.get_monotonic_time();
            if (x !== lx || y !== ly) {
                [lx, ly, still] = [x, y, now];
                this._hidePointer(false);
            } else if (now - still > POINTER_IDLE * 1e6) {
                this._hidePointer(true);
            }
            return GLib.SOURCE_CONTINUE;
        });
    }

    _hidePointer(hide) {
        if (!!this._pointerHidden === hide)
            return;
        const tracker = global.backend.get_cursor_tracker();
        if (hide)
            tracker.inhibit_cursor_visibility();
        else
            tracker.uninhibit_cursor_visibility();
        this._pointerHidden = hide;
    }

    disable() {
        this._qsInjections?.clear();
        this._qsInjections = null;
        if (this._barForMenu) {
            this._barForMenu = false;
            Main.layoutManager._updateVisibility();
        }
        this._game = false;
        this._syncPointer();
        if (this._moveId)
            GLib.source_remove(this._moveId);
        this._moveId = 0;
        this._pointer = null;
        const kbd = this._kbdLight;
        this._kbdLight = null;
        kbd?.disconnectObject(this);
        kbd?._sync?.();   // GNOME's own rule back
        this._ctlToggle?._settings.disconnectObject(this._ctlToggle);
        this._ctlIndicator?.quickSettingsItems.forEach(i => i.destroy());
        this._ctlIndicator?.destroy();
        this._ctlToggle = this._ctlIndicator = null;
        global.display.disconnect(this._focusId);
        this._focused?.disconnectObject(this);
        this._focused = null;
        if (this._game)
            this._dbus?.emit_signal('GameInFrontChanged', new GLib.Variant('(b)', [false]));
        this._dbus?.unexport();
        this._dbus = null;
        if (this._waitId)
            GLib.source_remove(this._waitId);
        this._waitId = null;
        if (!this._toggle)
            return;
        GLib.source_remove(this._timer);
        this._cancel.cancel();
        this._monitor?.cancel();
        for (const [obj, id] of this._signals)
            obj.disconnect(id);
        this._toggle.disconnect(this._clickedId);
        for (const item of this._toggle._profileItems.values()) {
            const id = this._itemIds?.get(item);
            if (id)
                item.disconnect(id);
        }
        this._injections.clear();
        this._section.destroy();
        const toggle = this._toggle;
        this._toggle = this._section = this._manualItem = this._appItem = this._profileSection = null;
        this._signals = this._itemIds = this._injections = this._monitor = this._cancel = this._timer = null;
        toggle._sync();   // GNOME's own look back
    }

    // The Ally's ASUS driver reports a keyboard light (asus::kbd_backlight)
    // that lights nothing (checked on the Ally, 2026-12-15), so GNOME's
    // Keyboard toggle is hidden here; disable gives it back.
    _hideKeyboardLight() {
        const items = Main.panel.statusArea.quickSettings._backlight?.quickSettingsItems ?? [];
        this._kbdLight = items.find(i => i._proxy?.g_interface_name === 'org.gnome.SettingsDaemon.Power.Keyboard') ?? null;
        if (!this._kbdLight)
            return;
        this._kbdLight.visible = false;
        this._kbdLight.connectObject('notify::visible', () => {
            if (this._kbdLight?.visible)
                this._kbdLight.visible = false;
        }, this);
    }

    // Spec 024: follow the focused window (and its fullscreen state and
    // class, which can change after it maps) and tell the controller helper.
    _watchFocus() {
        this._focused?.disconnectObject(this);
        this._focused = global.display.focus_window;
        this._focused?.connectObject(
            'notify::fullscreen', () => this._syncGame(),
            'notify::wm-class', () => this._syncGame(),
            'unmanaged', () => { this._focused = null; this._syncGame(); }, this);
        this._syncGame();
    }

    _syncGame() {
        const w = this._focused;
        const app = w ? Shell.WindowTracker.get_default().get_window_app(w) : null;
        const game = G.isGame(w && {
            wmClass: w.get_wm_class(), appId: app?.get_id() ?? null, fullscreen: w.is_fullscreen(),
        });
        if (game === this._game)
            return;
        this._game = game;
        this._syncPointer();
        this._ctlToggle?.sync();
        this._dbus?.emit_signal('GameInFrontChanged', new GLib.Variant('(b)', [game]));
    }

    _profile() {
        return this._toggle._proxy?.ActiveProfile ?? null;
    }

    // Choosing one of GNOME's modes while Manual is on leaves Manual.
    // GNOME destroys and rebuilds its items now and then: hook the new ones,
    // forget the gone ones.
    _hookItems() {
        const current = new Set(this._toggle._profileItems.values());
        this._itemIds ??= new Map();
        for (const item of [...this._itemIds.keys()]) {
            if (!current.has(item))
                this._itemIds.delete(item);
        }
        for (const item of current) {
            if (!this._itemIds.has(item))
                this._itemIds.set(item, item.connect('activate', () => this._status.manual && this._manual(false)));
        }
    }

    _afterSync() {
        if (!this._section)
            return;
        const v = M.view(this._status, this._profile());
        this._section.actor.visible = v.shown;
        this._manualItem.setOrnament(v.manual && !v.chosen ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
        this._syncProfiles(v.chosen);
        if (v.manual) {
            for (const item of this._toggle._profileItems.values())
                item.setOrnament(PopupMenu.Ornament.NONE);
            this._toggle.set({subtitle: v.subtitle, iconName: v.iconName, checked: true});
        }
        if (v.leave && !this._leaving)
            this._manual(false);
    }

    // One item per saved profile, rebuilt only when the names change.
    _syncProfiles(chosen) {
        const names = this._status.profiles ?? [];
        if (names.join('\n') !== this._profileNames) {
            this._profileNames = names.join('\n');
            this._profileSection.removeAll();
            for (const name of names) {
                const item = new PopupMenu.PopupMenuItem(name);
                item._beslintuProfile = name;
                item.connect('activate', () => this._useProfile(name));
                this._profileSection.addMenuItem(item);
            }
        }
        for (const item of this._profileSection._getMenuItems())
            item.setOrnament(item._beslintuProfile === chosen ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
    }

    async _useProfile(name) {
        const cancel = this._cancel;
        try {
            const proc = Gio.Subprocess.new(M.profileCommand(name, GLib.getenv('BESLINTU_HANDHELD_CMD')),
                Gio.SubprocessFlags.NONE);
            await proc.wait_async(cancel);
            if (!proc.get_successful() && proc.get_exit_status() !== 126)
                Main.notifyError('Could not change the power mode', `The profile ${name} could not be switched on.`);
        } catch (e) {
            if (isCancel(e))
                return;
            Main.notifyError('Could not change the power mode', e.message);
        }
        this._refresh();
    }

    async _refresh() {
        const cancel = this._cancel;
        let text = null;
        try {
            const [bytes] = await Gio.File.new_for_path(this._statusPath).load_contents_async(cancel);
            text = new TextDecoder().decode(bytes);
        } catch (e) {
            if (isCancel(e))
                return;
        }
        if (!this._toggle)
            return;
        this._status = M.parseStatus(text);
        this._toggle._sync();
    }

    async _manual(on) {
        const cancel = this._cancel;
        if (!on)
            this._leaving = true;
        try {
            const proc = Gio.Subprocess.new(M.manualCommand(on, GLib.getenv('BESLINTU_HANDHELD_CMD')),
                Gio.SubprocessFlags.NONE);
            await proc.wait_async(cancel);
            // 126: the password prompt was dismissed; nothing to report.
            if (!proc.get_successful() && proc.get_exit_status() !== 126)
                Main.notifyError('Could not change the power mode', on ? 'Manual could not be switched on.' : 'Manual could not be switched off.');
        } catch (e) {
            if (isCancel(e))
                return;
            Main.notifyError('Could not change the power mode', e.message);
        } finally {
            this._leaving = false;
        }
        this._refresh();
    }

    _openApp() {
        Main.panel.statusArea.quickSettings.menu.close();
        const app = Shell.AppSystem.get_default().lookup_app(APP);
        if (app && !GLib.getenv('BESLINTU_HANDHELD_APP')) {
            app.activate();
            return;
        }
        try {
            Gio.Subprocess.new(M.appCommand(GLib.getenv('BESLINTU_HANDHELD_APP')), Gio.SubprocessFlags.NONE);
        } catch (e) {
            Main.notifyError('Could not open Ally Control Center', e.message);
        }
    }

    // Close Ally Control Center when it is in front; otherwise open it, or
    // bring it forward (over a game, out of the minimized ones).
    _toggleApp() {
        const app = Shell.AppSystem.get_default().lookup_app(APP);
        if (!app) {
            this._openApp();
            return;
        }
        // A D-Bus call has no input event and so no time; mutter would
        // refuse a window brought forward without one.
        const now = global.display.get_current_time_roundtrip();
        const [win] = app.get_windows();
        if (win && win === global.display.focus_window)
            win.delete(now);
        else if (win)
            Main.activateWindow(win, now);
        else
            app.activate();
    }
}
