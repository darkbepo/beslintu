// Test helper for tests/headless-shell/run. Takes screenshots and drives a
// virtual mouse; what it does depends on $SCENARIO. Results go to $SHOTDIR.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import St from 'gi://St';
import GdkPixbuf from 'gi://GdkPixbuf';
import {getMixerControl} from 'resource:///org/gnome/shell/ui/status/volume.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {QuickToggle, QuickMenuToggle, QuickSlider, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';

const OUT = GLib.getenv('SHOTDIR');
const log_ = [];
const note = s => { log_.push(s); GLib.file_set_contents(`${OUT}/helper.txt`, log_.join('\n') + '\n'); };

// Set once the scenario has started. In 'awake' an extension before this one
// has no lock-screen mode, so GNOME disables and re-enables this helper at the
// lock too; the scenario must not start a second time.
let started = false;

export default class X {
    enable() {
        if (started && GLib.getenv('SCENARIO') === 'awake')
            return;
        started = true;
        const at = (ms, f) => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
            try { f(); } catch (e) { note(`ERROR ${e}`); }
            return false;
        });
        const shot = name => {
            const s = new Shell.Screenshot();
            const st = Gio.File.new_for_path(`${OUT}/${name}.png`).replace(null, false, Gio.FileCreateFlags.NONE, null);
            s.screenshot(false, st, (o, r) => { try { o.screenshot_finish(r); } catch (e) { note(`shot ${e}`); } st.close(null); });
        };
        const dev = Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
        const t = () => GLib.get_monotonic_time();
        const click = (ms, x, y, button) => {
            at(ms, () => dev.notify_absolute_motion(t(), x, y));
            at(ms + 200, () => dev.notify_button(t(), button, Clutter.ButtonState.PRESSED));
            at(ms + 300, () => dev.notify_button(t(), button, Clutter.ButtonState.RELEASED));
        };

        if (GLib.getenv('SCENARIO') === 'fans' || GLib.getenv('SCENARIO') === 'fans-bios') {
            at(2000, () => this._fans(at, click, shot, GLib.getenv('SCENARIO') === 'fans'));
            return;
        }

        if (GLib.getenv('SCENARIO') === 'controller') {
            // Spec 024: the handheld extension says when a game is in front
            // and the real controller helper (on a fake pad, see run) follows.
            const ext = () => Main.extensionManager.lookup('handheld@beslintu.github.io')?.stateObj;
            const plain = () => global.get_window_actors().map(a => a.meta_window)
                .find(w => w.get_title() === 'plain window');
            const settings = new Gio.Settings({schema_id: 'org.beslintu.handheld'});
            at(12000, () => { const w = plain(); note(`plain window: ${!!w}`); w?.activate(global.get_current_time()); });
            const tile = () => ext()?._ctlToggle;
            const tileState = what => note(`tile ${what}: "${tile()?.subtitle}" lit=${tile()?.checked} setting=${settings.get_string('controller-mode')}`);
            at(13000, () => { note(`plain window in front: game=${ext()?._game}`); tileState('with a plain window'); });
            at(14000, () => plain()?.make_fullscreen());
            at(15500, () => { note(`fullscreen: game=${ext()?._game}`); tileState('with it fullscreen'); shot('fullscreen'); });
            at(16000, () => plain()?.unmake_fullscreen());
            at(17500, () => note(`back in a window: game=${ext()?._game}`));
            at(18000, () => tile()?.emit('clicked', 0));
            at(19000, () => tileState('after a tap'));
            at(20000, () => {
                Main.panel.statusArea.quickSettings.menu.open();
                tile()?.menu.open();
            });
            at(20800, () => { shot('tile-menu'); tile()?._items.get('auto')?.activate(Clutter.get_current_event()); });
            at(21500, () => { tileState('after Automatic in its menu'); Main.panel.statusArea.quickSettings.menu.close(); });
            at(22000, () => { shot('after'); shot('done'); });
            return;
        }

        if (GLib.getenv('SCENARIO') === 'quick') {
            // Quick Settings from the bottom panel at the Ally's size: the
            // menu, then its power button's submenu, must stay on screen.
            const qs = Main.panel.statusArea.quickSettings;
            const box = () => qs.menu.actor ?? qs.menu.box;
            const bounds = what => {
                const a = qs.menu.box, [x, y] = a.get_transformed_position();
                const [, , mh] = [0, 0, global.stage.height];
                note(`${what}: top ${Math.round(y)} bottom ${Math.round(y + a.height)} screen ${mh} on screen: ${y >= 0 && y + a.height <= mh}`);
            };
            // What the Ally has and this session lacks: the volume and
            // brightness sliders, Bluetooth, Airplane Mode and Night Light.
            at(3000, () => {
                const ind = new SystemIndicator();
                for (const icon of ['audio-volume-high-symbolic', 'audio-input-microphone-symbolic', 'display-brightness-symbolic'])
                    ind.quickSettingsItems.push(new QuickSlider({iconName: icon}));
                for (const title of ['Bluetooth', 'Airplane Mode', 'Night Light', 'Mobile Devices', 'Wired', 'Location'])
                    ind.quickSettingsItems.push(new QuickToggle({title, iconName: 'emblem-system-symbolic'}));
                qs.addExternalIndicator(ind);
                for (const item of ind.quickSettingsItems)
                    if (item instanceof QuickSlider)
                        item.get_parent()?.layout_manager?.child_set_property?.(item.get_parent(), item, 'column-span', 2);
            });
            at(4000, () => { qs.menu.open(); });
            at(5000, () => { bounds('Quick Settings'); shot('qs'); });
            at(5500, () => { qs._system?._systemItem?.menu?.open(); });
            at(6500, () => {
                bounds('with the power menu'); shot('power');
                const pm = qs._system?._systemItem?.menu?.actor, [, y] = pm?.get_transformed_position() ?? [0, NaN];
                note(`Power Off on screen: ${pm?.is_mapped() && y >= 0 && y + pm.height <= global.stage.height}`);
            });
            at(7000, () => { qs.menu.close(); shot('after'); });
            return;
        }

        if (GLib.getenv('SCENARIO') === 'buttons') {
            // The Ally's two buttons, as the kernel sends them (evdev codes).
            const ARMOURY = 148, COMMAND = 186, PADDLE = 185;   // KEY_PROG1, KEY_F16, KEY_F15
            const kbd = Clutter.get_default_backend().get_default_seat()
                .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
            const press = code => {
                const t = GLib.get_monotonic_time();
                kbd.notify_key(t, code, Clutter.KeyState.PRESSED);
                kbd.notify_key(t + 30000, code, Clutter.KeyState.RELEASED);
            };
            const app = () => global.display.list_all_windows().find(w => w.get_title() === 'Ally Control Center');
            const appState = () => app() ? `shown focused=${global.display.focus_window === app()}` : 'gone';
            const qs = () => Main.panel.statusArea.quickSettings.menu.isOpen;
            at(1500, () => {
                const K = 'org.gnome.settings-daemon.plugins.media-keys';
                const list = new Gio.Settings({schema_id: K}).get_strv('custom-keybindings');
                const ours = list.map(p => new Gio.Settings({schema_id: `${K}.custom-keybinding`, path: p}))
                    .find(c => c.get_string('command') === 'ally-control-center --toggle');
                note(ours ? `custom shortcut: name='${ours.get_string('name')}' command='${ours.get_string('command')}' binding='${ours.get_string('binding')}'`
                    : 'custom shortcut: none');
                const qsKeys = new Gio.Settings({schema_id: 'org.gnome.shell.keybindings'}).get_strv('toggle-quick-settings');
                note(`Quick Settings shortcut: [${qsKeys.map(k => `'${k}'`).join(', ')}]`);
            });
            at(3000, () => press(ARMOURY));
            at(8000, () => { note(`Armoury Crate: app ${appState()}`); shot('app'); press(ARMOURY); });
            at(11000, () => { note(`Armoury Crate again: app ${appState()}`); press(COMMAND); });
            at(12500, () => { note(`Command Center: Quick Settings open=${qs()}`); shot('qs'); press(COMMAND); });
            at(14000, () => { note(`Command Center again: Quick Settings open=${qs()}`); press(ARMOURY); });
            // Over a fullscreen window (a game) the top bar is hidden.
            const ext = () => Main.extensionManager.lookup('handheld@beslintu.github.io')?.stateObj;
            const ptr = Clutter.get_default_backend().get_default_seat()
                .create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
            const bar = () => Main.layoutManager.panelBox.visible ? 'shown' : 'hidden';
            // The pointer off the top bar: GNOME would switch to the menu under it.
            at(19000, () => { app()?.make_fullscreen(); ptr.notify_absolute_motion(GLib.get_monotonic_time(), 900, 700); });
            at(20500, () => { note(`fullscreen: ${app()?.is_fullscreen()} bar ${bar()}`); press(COMMAND); });
            at(21500, () => { note(`Command Center over fullscreen: Quick Settings open=${qs()} bar ${bar()}`); shot('qs-full'); press(COMMAND); });
            at(22500, () => { note(`closed over fullscreen: Quick Settings open=${qs()} bar ${bar()}`); press(PADDLE); });
            at(24000, () => {
                note(`back paddle: app grid shown=${Main.overview.visible && Main.overview.dash.showAppsButton.checked}`);
                Main.overview.hide();
            });
            // A still pointer hides over a game, and is back when it moves.
            const tracker = global.backend.get_cursor_tracker();
            at(25500, () => { ext()._game = true; ext()._syncPointer(); });
            at(28500, () => { note(`still over a game: pointer hidden=${!!ext()._pointerHidden}`); ptr.notify_relative_motion(GLib.get_monotonic_time(), 20, 10); });
            at(29200, () => { note(`moved: pointer hidden=${!!ext()._pointerHidden}`); ext()._game = false; ext()._syncPointer(); });
            at(29400, () => { note(`no game: pointer hidden=${!!ext()._pointerHidden} visible=${tracker.get_pointer_visible()}`); Main.screenShield.lock(false); });
            at(31000, () => press(ARMOURY));
            at(32000, () => press(COMMAND));
            at(35000, () => {
                note(`locked: active=${Main.screenShield.locked} app ${appState()} Quick Settings open=${qs()}`);
                shot('after');
                shot('done');
            });
            return;
        }

        if (GLib.getenv('SCENARIO') === 'ally-app') {
            // Ally Control Center (spec 021) on a fake status and helper.
            const launch = args => {
                const l = new Gio.SubprocessLauncher({flags: Gio.SubprocessFlags.NONE});
                l.setenv('WAYLAND_DISPLAY', 'wayland-0', true);
                l.spawnv(['sh', '-c', `exec "$0" "$@" >> "${GLib.getenv('SHOTDIR')}/acc-app.log" 2>&1`,
                    GLib.getenv('BESLINTU_ACC_BIN'), ...args]);
            };
            // As the shell starts a command (a button's shortcut): with an
            // activation token, which Wayland needs to bring a window forward.
            const shellLaunch = args => Gio.AppInfo.create_from_commandline(
                [GLib.getenv('BESLINTU_ACC_BIN'), ...args].map(a => GLib.shell_quote(a)).join(' '),
                'Ally Control Center', Gio.AppInfoCreateFlags.SUPPORTS_STARTUP_NOTIFICATION)
                .launch([], global.create_app_launch_context(0, -1));
            const win = () => global.display.list_all_windows().find(w => w.get_title() === 'Ally Control Center');
            const launch_game = () => {
                const l = new Gio.SubprocessLauncher({flags: Gio.SubprocessFlags.NONE});
                l.setenv('WAYLAND_DISPLAY', 'wayland-0', true);
                l.spawnv(['gjs', '-c', "imports.gi.versions.Gtk = '4.0'; const {Gtk, GLib} = imports.gi; Gtk.init(); " +
                    "new Gtk.Window({title: 'Game', default_width: 900, default_height: 600}).present(); new GLib.MainLoop(null, false).run();"]);
            };
            const state = () => win() ? `shown focused=${global.display.focus_window === win()}` : 'gone';
            const kbd = Clutter.get_default_backend().get_default_seat()
                .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
            const press = keyval => {
                const t = GLib.get_monotonic_time();
                kbd.notify_keyval(t, keyval, Clutter.KeyState.PRESSED);
                kbd.notify_keyval(t + 20000, keyval, Clutter.KeyState.RELEASED);
            };
            at(1000, () => launch([]));
            at(7000, () => { note(`window: ${state()}`); shot('app'); });
            for (const t of [7500, 7700, 7900])
                at(t, () => press(Clutter.KEY_Right));
            at(11000, () => { shot('limit'); shellLaunch(['--toggle']); });
            at(14000, () => note(`toggle in front: ${state()}`));
            at(14500, () => shellLaunch(['--toggle']));
            at(20000, () => note(`toggle while closed: ${state()}`));
            // A game in front of it: the button brings it forward.
            at(20500, () => launch_game());
            at(24000, () => note(`game in front: ${global.display.focus_window?.get_title() === 'Game'}`));
            at(24500, () => shellLaunch(['--toggle']));
            at(28000, () => note(`toggle behind a game: ${state()} attention=${win()?.demands_attention}`));
            at(28500, () => win()?.minimize());
            at(29500, () => shellLaunch(['--toggle']));
            at(33000, () => {
                note(`toggle while minimized: ${win() && !win().minimized ? state() : 'still minimized'} attention=${win()?.demands_attention}`);
                shot('after');
                shot('done');
            });
            return;
        }

        if (GLib.getenv('SCENARIO') === 'handheld') {
            // Manual in GNOME's Power Mode menu (spec 021), with a fake helper.
            const ind = () => Main.panel.statusArea.quickSettings._powerProfiles;
            const toggle = () => ind()._powerProfilesToggle;
            const ext = () => Main.extensionManager.lookup('handheld@beslintu.github.io')?.stateObj;
            const label = item => item.label?.text ?? '';
            const flat = items => items.flatMap(i =>
                i instanceof PopupMenu.PopupMenuSection ? (i.actor.visible ? flat(i._getMenuItems()) : []) : [i]);
            const menu = () => flat(toggle().menu._getMenuItems())
                .filter(i => !(i instanceof PopupMenu.PopupSeparatorMenuItem) && label(i)).map(label);
            const checked = item => item._ornament === PopupMenu.Ornament.CHECK;
            const gnomeChecked = () => [...toggle()._profileItems].filter(([, i]) => checked(i)).map(([p]) => p).join(',') || 'none';
            // The Ally's keyboard light lights nothing: GNOME's toggle is
            // found and kept hidden even when GNOME shows it.
            at(4200, () => {
                const k = ext()?._kbdLight;
                k?.set({visible: true});
                note(`keyboard light toggle found: ${!!k}, hidden: ${k ? !k.visible : 'n/a'}`);
            });
            const manualState = () => checked(ext()._manualItem) ? 'checked' : 'unchecked';
            at(3000, () => note(`menu: ${menu().filter(l => l !== 'Power Settings').join(', ')}`));
            at(3500, () => ext()._manualItem.activate(null));
            at(7000, () => note(`after Manual: profile=${toggle()._proxy.ActiveProfile} subtitle=${toggle().subtitle} ` +
                `icon=${toggle().iconName} manual=${manualState()} gnome=${gnomeChecked()} ` +
                `panel=${ind()._indicator.icon_name} ${ind()._indicator.visible ? 'shown' : 'hidden'}`));
            at(7100, () => { Main.panel.statusArea.quickSettings.menu.open(); toggle().menu.open(); });
            at(7400, () => { shot('manual'); toggle().menu.close(); Main.panel.statusArea.quickSettings.menu.close(); });
            at(7700, () => toggle()._profileItems.get('balanced').activate(null));
            at(11000, () => note(`after Balanced: profile=${toggle()._proxy.ActiveProfile} subtitle=${toggle().subtitle} manual=${manualState()}`));
            at(11500, () => ext()._appItem.activate(null));
            at(12000, () => ext()._manualItem.activate(null));
            at(15000, () => Gio.Subprocess.new(['powerprofilesctl', 'set', 'power-saver'], Gio.SubprocessFlags.NONE));
            at(19000, () => note(`after a mode chosen elsewhere: profile=${toggle()._proxy.ActiveProfile} subtitle=${toggle().subtitle} manual=${manualState()}`));
            // Spec 027: a saved profile from the menu.
            const profileItems = () => ext()._profileSection._getMenuItems();
            at(19300, () => profileItems().find(i => label(i) === 'Max FPS').activate(null));
            at(22500, () => note(`after Max FPS: profile=${toggle()._proxy.ActiveProfile} subtitle=${toggle().subtitle} ` +
                `manual=${manualState()} profiles=${profileItems().filter(checked).map(label).join(',') || 'none'}`));
            at(22600, () => { Main.panel.statusArea.quickSettings.menu.open(); toggle().menu.open(); });
            at(22900, () => { shot('profiles'); toggle().menu.close(); Main.panel.statusArea.quickSettings.menu.close(); });
            at(23200, () => Main.extensionManager.disableExtension('handheld@beslintu.github.io'));
            at(24500, () => {
                note(`disabled: GNOME's toggle back: ${!menu().includes('Manual') && toggle().subtitle === 'Performance'}`);
                shot('after');
                shot('done');
            });
            return;
        }

        if (GLib.getenv('SCENARIO') === 'osk-apps') {
            // Read-only text (top) and a text box (bottom 200 px): the
            // keyboard opens only where the app asks for it.
            Main.inputMethod.connect('input-panel-state', (_m, st) => note(`app asked: panel ${st}`));
            Main.inputMethod.connect('cursor-location-changed', (_m, r) =>
                note(`cursor at ${Math.round(r.origin.x)},${Math.round(r.origin.y)} ${Math.round(r.size.width)}x${Math.round(r.size.height)}`));
            const touch = Clutter.get_default_backend().get_default_seat()
                .create_virtual_device(Clutter.InputDeviceType.TOUCHSCREEN_DEVICE);
            const tap = part => {
                const w = global.display.focus_window;
                if (!w)
                    return note('no window');
                const r = w.get_frame_rect();
                const y = part === 'text' ? r.y + r.height * 0.3 : r.y + r.height - 100;
                note(`tap ${part} at ${Math.round(r.x + r.width / 2)},${Math.round(y)}`);
                touch.notify_touch_down(GLib.get_monotonic_time(), 0, r.x + r.width / 2, y);
                touch.notify_touch_up(GLib.get_monotonic_time() + 80000, 0);
            };
            const kb = () => !!Main.extensionManager.lookup('gjsosk@vishram1123.com')?.stateObj?.Keyboard?.opened;
            at(16000, () => tap('text'));
            at(18000, () => { note(`after tapping read-only text: keyboard=${kb()}`); shot('text'); });
            at(18500, () => tap('box'));
            at(20500, () => { note(`after tapping the text box: keyboard=${kb()}`); shot('after'); });
            at(21000, () => tap('text'));
            at(23000, () => { note(`after tapping read-only text again: keyboard=${kb()}`); shot('done'); });
            return;
        }

        if (GLib.getenv('SCENARIO') === 'brave') {
            // Does Brave tell the shell a text field has focus? The run script
            // opens a page whose only field has autofocus.
            let seen = false, title = '';
            GLib.timeout_add(GLib.PRIORITY_DEFAULT, 250, () => {
                const w = global.display.focus_window;
                if (w && /brave/i.test(w.get_wm_class() ?? ''))
                    title = w.get_title();
                if (w && /brave/i.test(w.get_wm_class() ?? '') && Main.inputMethod.currentFocus?.is_focused())
                    seen = true;
                return true;
            });
            // Then a touch tap on the field (it fills the page) must open the
            // floating keyboard.
            const touch = Clutter.get_default_backend().get_default_seat()
                .create_virtual_device(Clutter.InputDeviceType.TOUCHSCREEN_DEVICE);
            const tapField = () => {
                const w = global.display.focus_window;
                if (!w)
                    return;
                const r = w.get_frame_rect();
                const x = r.x + r.width / 2, y = r.y + r.height * 0.7;
                touch.notify_touch_down(GLib.get_monotonic_time(), 0, x, y);
                touch.notify_touch_up(GLib.get_monotonic_time() + 80000, 0);
            };
            Main.inputMethod.connect('input-panel-state', (_m, st) => note(`app asked: panel ${st}`));
            Main.inputMethod.connect('cursor-location-changed', (_m, r) =>
                note(`cursor at ${Math.round(r.origin.x)},${Math.round(r.origin.y)} ${Math.round(r.size.width)}x${Math.round(r.size.height)}`));
            const kb = () => Main.extensionManager.lookup('gjsosk@vishram1123.com')?.stateObj?.Keyboard;
            at(20000, tapField);
            at(23000, () => {
                note(`brave window: ${title || 'NONE'}`);
                note(`text field reported: ${seen}`);
                note(`keyboard opened by a tap: ${!!kb()?.opened}`);
                shot('after');
            });
            // Closed with its X, a tap on the still-focused field brings it back.
            // The real X, by touch: the tap on it must not count as one in the page.
            at(24000, () => {
                const walk = a => a.has_style_class_name?.('close_btn') && a.is_mapped() ? a
                    : a.get_children().reduce((found, c) => found ?? walk(c), null);
                const x = kb() ? walk(kb()) : null;
                if (!x)
                    return note('X button: NOT FOUND');
                const [bx, by] = x.get_transformed_position(), [bw, bh] = x.get_transformed_size();
                touch.notify_touch_down(GLib.get_monotonic_time(), 0, bx + bw / 2, by + bh / 2);
                touch.notify_touch_up(GLib.get_monotonic_time() + 80000, 0);
            });
            at(26000, () => note(`closed with its X: ${kb()?.opened === false}`));
            at(26500, tapField);
            at(29500, () => { note(`opened again by a tap: ${!!kb()?.opened}`); shot('again'); });
            return;
        }

        if (GLib.getenv('SCENARIO') === 'lock') {
            at(2000, () => this._lock(at, shot));
            return;
        }

        if (GLib.getenv('SCENARIO') === 'names') {
            at(2000, () => this._names(at, shot));
            return;
        }

        if (GLib.getenv('SCENARIO') === 'clipboard') {
            at(2000, () => this._clipboard(at, shot));
            return;
        }

        if (GLib.getenv('SCENARIO') === 'wallpaper') {
            at(2000, () => this._wallpaper(at, shot));
            return;
        }

        if (GLib.getenv('SCENARIO') === 'pointer') {
            // Spec 024: the controller helper's PointerVelocity, over D-Bus as it sends it.
            const say = (vx, vy) => Gio.DBus.session.call('org.gnome.Shell', '/org/beslintu/Handheld',
                'org.beslintu.Handheld', 'PointerVelocity', new GLib.Variant('(dd)', [vx, vy]), null,
                Gio.DBusCallFlags.NONE, 1000, null, (c, r) => { try { c.call_finish(r); } catch (e) { note(`call ${e}`); } });
            const dev = Clutter.get_default_backend().get_default_seat().create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
            let x0, y0;
            const pos = () => global.get_pointer().slice(0, 2);
            at(2000, () => dev.notify_absolute_motion(GLib.get_monotonic_time(), 300, 300));
            at(2500, () => { [x0, y0] = pos(); say(400, -200); });
            at(2750, () => say(400, -200));     // said again, as the helper does every 0.25 s
            at(3000, () => { const [x, y] = pos(); note(`after 0.5 s at 400,-200: moved ${Math.round(x - x0)},${Math.round(y - y0)}`); [x0, y0] = pos(); });
            at(4000, () => { const [x, y] = pos(); note(`not said again (last at 2.75 s, lasts 0.6 s): stopped after ${Math.round(x - x0)} more`); say(0, 0); });
            at(4200, () => { [x0, y0] = pos(); say(300, 0); });
            at(4400, () => say(0, 0));
            at(4900, () => { const [x] = pos(); note(`stopped when told: ${Math.round(x - x0)} px in 0.2 s, then still`); shot('after'); shot('done'); });
            return;
        }

        if (GLib.getenv('SCENARIO') === 'starting') {
            this._starting(at, shot);
            return;
        }

        if (GLib.getenv('SCENARIO') === 'watch') {
            at(2000, () => this._watch(at, shot));
            return;
        }

        if (GLib.getenv('SCENARIO') === 'awake') {
            at(3000, () => this._awake(at, click, shot));
            return;
        }

        if (GLib.getenv('SCENARIO') === 'compact') {
            at(3000, () => this._compact(at, shot));
            return;
        }

        if (GLib.getenv('SCENARIO') === 'volume') {
            at(3000, () => this._volume(at, click, shot));
            return;
        }

        if (['ssh', 'rename', 'desktop'].includes(GLib.getenv('SCENARIO'))) {
            // Wait (up to 25 s) for DING's desktop window, then test.
            const isDesk = a => a instanceof Meta.WindowActor &&
                (a.get_meta_window()?.get_window_type() === Meta.WindowType.DESKTOP ||
                 !!a.get_meta_window()?.customJS_ding?._keepAtBottom);
            const started = Date.now();
            GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => {
                const ready = global.window_group.get_children().some(isDesk);
                if (!ready && Date.now() - started < 25000)
                    return true;
                if (GLib.getenv('SCENARIO') === 'rename')
                    this._rename(at, click, shot);
                else if (GLib.getenv('SCENARIO') === 'desktop')
                    this._desktop(at, click, shot, isDesk);
                else
                    this._ssh(at, click, shot, isDesk);
                return false;
            });
            return;
        }

        // keyboard: drag the floating keyboard by its move bar.
        at(12000, () => shot('before'));
        at(12500, () => dev.notify_absolute_motion(t(), 640, 580));
        at(12800, () => dev.notify_button(t(), Clutter.BUTTON_PRIMARY, Clutter.ButtonState.PRESSED));
        for (let i = 1; i <= 10; i++)
            at(12900 + i * 50, () => dev.notify_absolute_motion(t(), 640 - i * 20, 580 - i * 35));
        at(13600, () => dev.notify_button(t(), Clutter.BUTTON_PRIMARY, Clutter.ButtonState.RELEASED));
        at(14200, () => shot('after'));
    }

    // The floating keyboard through three locks and unlocks, driven by a
    // virtual touchscreen: on the lock screen a tap on the password field
    // opens it; back in the session a tap on the overview's search field does.
    _lock(at, shot) {
        const UUID = 'gjsosk@vishram1123.com';
        const ext = () => Main.extensionManager.lookup(UUID);
        const kb = () => ext()?.stateObj?.Keyboard ?? null;
        const touch = Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.TOUCHSCREEN_DEVICE);
        const t = () => GLib.get_monotonic_time();
        const tap = (x, y) => {
            touch.notify_touch_down(t(), 0, x, y);
            at(80, () => touch.notify_touch_up(t(), 0));
        };
        const centre = a => {
            const [x, y] = a.get_transformed_position(), [w, h] = a.get_transformed_size();
            return [Math.round(x + w / 2), Math.round(y + h / 2)];
        };
        const state = where => note(`${where}: active=${ext()?.state === 1} keyboard=${!!kb()} opened=${!!kb()?.opened}`);
        const dbg = where => note(`  dbg ${where}: lastInput=${ext()?.stateObj?.lastInputMethod} imFocus=${Main.inputMethod.currentFocus} focused=${Main.inputMethod.currentFocus?.is_focused?.()} keyFocus=${global.stage.key_focus} touchMode=${Clutter.get_default_backend().get_default_seat().get_touch_mode()}`);
        const round = r => {
            const base = (r - 1) * 14000;
            at(base + 0, () => { state(`round ${r} before lock`); Main.screenShield.lock(false); });
            at(base + 2500, () => { state(`round ${r} locked`); tap(640, 400); });
            at(base + 4500, () => {
                const entry = Main.screenShield._dialog?._authPrompt?._entry;
                note(`round ${r} password field: ${entry?.is_mapped() ? 'shown' : 'NOT SHOWN'}`);
                if (entry?.is_mapped())
                    tap(...centre(entry));
            });
            at(base + 6400, () => dbg('lock'));
            at(base + 6500, () => {
                state(`round ${r} after tapping the password field`); shot(`lock${r}`);
                const entry = Main.screenShield._dialog?._authPrompt?._entry, k = kb();
                const bottom = entry ? entry.get_transformed_position()[1] + entry.height : NaN;
                const top = k?.is_mapped() ? k.get_transformed_position()[1] : NaN;
                note(`round ${r} password field above the keyboard: ${bottom <= top ? 'yes' : `NO (field ends ${Math.round(bottom)}, keyboard starts ${Math.round(top)})`}`);
            });
            at(base + 6700, () => {
                const walk = x => (x instanceof St.Button && x.label === 'q' && x.is_mapped()) ? x
                    : x.get_children().reduce((r, c) => r ?? walk(c), null);
                const key = kb() ? walk(kb()) : null;
                note(`round ${r} q key: ${key ? 'found' : 'NOT FOUND'}`);
                if (key)
                    tap(...centre(key));
            });
            at(base + 7300, () => note(`round ${r} password typed: ${Main.screenShield._dialog?._authPrompt?._entry?.get_text()?.length ?? 0} characters`));
            at(base + 7500, () => Main.screenShield.deactivate(false));
            at(base + 9500, () => { state(`round ${r} unlocked`); Main.overview.show(); });
            at(base + 11000, () => tap(...centre(Main.overview.searchEntry)));
            at(base + 12400, () => dbg('session'));
            at(base + 12500, () => { state(`round ${r} after tapping the search field`); shot(`session${r}`); Main.overview.hide(); });
        };
        for (let r = 1; r <= 3; r++)
            round(r);
        at(3 * 14000 + 500, () => shot('after'));
    }

    _ssh(at, click, shot, isDesk) {
        let row;
        at(1000, () => {
            const card = global.window_group.get_children().find(a => a.has_style_class_name?.('beslintu-ssh-card'));
            const kids = global.window_group.get_children();
            const desk = kids.find(isDesk);
            note(`card=${!!card} visible=${card?.visible} desktop-window=${!!desk}`);
            note(`stack: ` + kids.map(k => k instanceof Meta.WindowActor ? `window(${k.get_meta_window()?.get_title()})` : k.constructor.name).join(', '));
            if (desk)
                note(`card above desktop window: ${kids.indexOf(card) > kids.indexOf(desk)}`);
            row = card?.get_child_at_index(1)?.get_child_at_index(0);
            if (row) {
                const [x, y] = row.get_transformed_position();
                const [w, h] = row.get_transformed_size();
                row._c = [Math.round(x + w / 2), Math.round(y + h / 2)];
                note(`first row at ${row._c}`);
            }
            shot('before');
        });
        // Centre of the first visible actor under `root` showing `text`.
        const find = (root, text) => {
            const walk = a => {
                if (a instanceof St.Label && a.text === text && a.is_mapped())
                    return a;
                for (const c of a.get_children()) {
                    const r = walk(c);
                    if (r)
                        return r;
                }
                return null;
            };
            const l = walk(root);
            if (!l)
                return null;
            const [x, y] = l.get_transformed_position(), [w, h] = l.get_transformed_size();
            return [Math.round(x + w / 2), Math.round(y + h / 2)];
        };
        const clickText = (root, text) => {
            const c = find(root, text);
            note(`${text}: ${c ? 'found' : 'NOT FOUND'}`);
            if (c)
                click(0, ...c, Clutter.BUTTON_PRIMARY);
        };
        const more = () => card()?.get_children().find(a => a.has_style_class_name?.('bssh-more'));
        const moreShown = () => !!more()?.visible && more().label === '1 hidden ▾';
        const clickMore = () => {
            const m = more();
            note(`hidden button: ${m?.visible ? m.label : 'NOT FOUND'}`);
            if (m?.visible) {
                const [x, y] = m.get_transformed_position(), [w, h] = m.get_transformed_size();
                click(0, Math.round(x + w / 2), Math.round(y + h / 2), Clutter.BUTTON_PRIMARY);
            }
        };
        const card = () => global.window_group.get_children().find(a => a.has_style_class_name?.('beslintu-ssh-card'));
        const rows = () => card()?.get_child_at_index(1)?.get_children().length ?? 0;
        let alias, n0;
        at(1500, () => { if (row) click(0, ...row._c, Clutter.BUTTON_PRIMARY); });
        // Right-click: the menu; copy.
        at(2500, () => {
            alias = row?.get_child().get_child_at_index(1).get_child_at_index(0).text;
            n0 = rows();
            if (row) click(0, ...row._c, Clutter.BUTTON_SECONDARY);
        });
        at(3300, () => shot('menu'));
        at(3800, () => clickText(Main.uiGroup, `Copy “ssh ${alias}”`));
        at(4600, () => St.Clipboard.get_default().get_text(St.ClipboardType.CLIPBOARD,
            (_c, text) => note(`clipboard=${text}`)));
        // Hide it: one row fewer, "1 hidden", the file has it.
        at(5000, () => { if (row) click(0, ...row._c, Clutter.BUTTON_SECONDARY); });
        at(5800, () => clickText(Main.uiGroup, 'Hide from card'));
        at(7500, () => {
            const [ok, bytes] = GLib.file_get_contents(`${GLib.get_user_config_dir()}/beslintu/ssh-card-hidden`);
            note(`hidden file=${ok ? new TextDecoder().decode(bytes).trim() : ''}`);
            note(`hide: rows ${n0} -> ${rows()}, hidden button=${moreShown()}`);
            note(`hidden ok: ${rows() === n0 - 1 && moreShown()}`);
            shot('after');
        });
        // Show it again from "1 hidden".
        at(8500, () => clickMore());
        at(9300, () => shot('hidden-menu'));
        at(9800, () => clickText(Main.uiGroup, `Show ${alias}`));
        at(11500, () => note(`shown again: ${rows() === n0 && !more()?.visible}`));
        at(11800, () => shot('done'));
    }

    // Rename the first host (alpha) to gamma; first try a taken name (beta).
    // Desktop items (spec 022), with DING, the status card and the SSH card
    // (a made-up ~/.ssh/config): Super+Shift+D hides them and clicks reach
    // the background; its menu's Show Desktop Items, the Quick Settings tile
    // and the shortcut switch them; a card made while hidden starts hidden;
    // the state is kept when the extension is turned off and on (a login).
    _desktop(at, click, shot, isDesk) {
        const UUID = 'desktop-items@beslintu.github.io';
        const settings = new Gio.Settings({schema_id: 'org.gnome.shell.extensions.beslintu-desktop'});
        const kb = Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
        const keys = (...names) => {
            const syms = names.map(n => Clutter[`KEY_${n}`]);
            for (const k of syms)
                kb.notify_keyval(GLib.get_monotonic_time(), k, Clutter.KeyState.PRESSED);
            for (const k of syms.reverse())
                kb.notify_keyval(GLib.get_monotonic_time(), k, Clutter.KeyState.RELEASED);
        };
        const centre = a => {
            const [x, y] = a.get_transformed_position(), [w, h] = a.get_transformed_size();
            return [Math.round(x + w / 2), Math.round(y + h / 2)];
        };
        const cls = c => a => a.has_style_class_name?.(c);
        const status = () => Main.layoutManager._backgroundGroup.get_children().find(cls('beslintu-status-card'));
        const ssh = () => global.window_group.get_children().find(cls('beslintu-ssh-card'));
        const desks = () => global.window_group.get_children().filter(isDesk);
        const items = () => [...desks(), status(), ssh()].filter(a => a);
        const hidden = a => a.opacity === 0 && a.has_clip;
        const shown = a => a.opacity === 255 && !a.has_clip;
        const state = () => {
            const all = items();
            return all.every(hidden) ? 'hidden' : all.every(shown) ? 'shown' : `mixed(${all.map(a => `${a.opacity}${a.has_clip ? 'c' : ''}`)})`;
        };
        const menu = () => Main.layoutManager._bgManagers[0].backgroundActor._backgroundMenu;
        const entry = () => menu()._getMenuItems().find(i => i.label?.text === 'Show Desktop Items');
        const find = (a, test) => test(a) ? a : a.get_children().reduce((r, c) => r ?? find(c, test), null);
        const tile = () => find(Main.panel.statusArea.quickSettings.menu.actor, cls('beslintu-desktop-items'));
        let row;
        at(1000, () => {
            note(`items: icon windows=${desks().length} status card=${!!status()?.visible} ssh card=${!!ssh()?.visible}`);
            note(`start: ${state()} setting=${settings.get_boolean('items-hidden')}`);
            note(`menu entry while shown: ${entry()?.visible}`);
            row = ssh()?.get_child_at_index(1)?.get_child_at_index(0);
            shot('before');
        });
        at(1500, () => keys('Super_L', 'Shift_L', 'd'));
        at(2600, () => note(`after Super+Shift+D: ${state()} setting=${settings.get_boolean('items-hidden')}`));
        // A click where the SSH card's first host was: nothing runs; a
        // right-click there opens GNOME's background menu with the entry.
        at(3000, () => row && click(0, ...centre(row), Clutter.BUTTON_PRIMARY));
        at(3600, () => row && click(0, ...centre(row), Clutter.BUTTON_SECONDARY));
        at(4500, () => {
            note(`right-click opens the background menu: ${!!menu()?.isOpen}`);
            note(`menu entry while hidden: ${entry()?.visible} first=${menu()._getMenuItems()[0] === entry()}`);
            shot('hidden-menu');
        });
        at(4800, () => entry() && click(0, ...centre(entry()), Clutter.BUTTON_PRIMARY));
        at(5800, () => note(`after Show Desktop Items: ${state()} menu open=${!!menu()?.isOpen}`));
        // The tile in the system menu.
        at(6000, () => {
            note(`tile: checked=${tile()?.checked} subtitle=${tile()?.subtitle}`);
            Main.panel.statusArea.quickSettings.menu.open();
        });
        at(7000, () => tile() && click(0, ...centre(tile()), Clutter.BUTTON_PRIMARY));
        at(8000, () => {
            note(`after the tile: ${state()} checked=${tile()?.checked} subtitle=${tile()?.subtitle}`);
            shot('tile');
            Main.panel.statusArea.quickSettings.menu.close();
        });
        // A card made while hidden starts hidden.
        at(8500, () => Main.extensionManager.disableExtension('status-card@beslintu.github.io'));
        at(9000, () => Main.extensionManager.enableExtension('status-card@beslintu.github.io'));
        at(11800, () => note(`card made while hidden: ${status() && hidden(status())}`));
        // Off: everything back; on again: still hidden (as after a login).
        at(12000, () => Main.extensionManager.disableExtension(UUID));
        at(12500, () => note(`turned off: ${state()}`));
        at(13000, () => Main.extensionManager.enableExtension(UUID));
        at(13600, () => note(`turned on again: ${state()} setting=${settings.get_boolean('items-hidden')}`));
        at(14000, () => keys('Super_L', 'Shift_L', 'd'));
        at(15000, () => {
            note(`Super+Shift+D again: ${state()} setting=${settings.get_boolean('items-hidden')}`);
            shot('after');
        });
        at(15500, () => shot('done'));
    }

    _rename(at, click, shot) {
        const card = () => global.window_group.get_children().find(a => a.has_style_class_name?.('beslintu-ssh-card'));
        const firstRow = () => card()?.get_child_at_index(1)?.get_child_at_index(0);
        const centre = a => {
            const [x, y] = a.get_transformed_position(), [w, h] = a.get_transformed_size();
            return [Math.round(x + w / 2), Math.round(y + h / 2)];
        };
        const walk = (a, test) => {
            if (test(a) && a.is_mapped())
                return a;
            for (const c of a.get_children()) {
                const r = walk(c, test);
                if (r)
                    return r;
            }
            return null;
        };
        const label = (root, text) => walk(root, a => a instanceof St.Label && a.text === text);
        const nameOf = row => row?.get_child().get_child_at_index(1).get_child_at_index(0).text;
        let entry, button;
        at(1000, () => {
            note(`card shows first: ${nameOf(firstRow())}`);
            shot('before');
            click(0, ...centre(firstRow()), Clutter.BUTTON_SECONDARY);
        });
        at(1900, () => {
            const item = label(Main.uiGroup, 'Rename…');
            note(`Rename…: ${item ? 'found' : 'NOT FOUND'}`);
            if (item)
                click(0, ...centre(item), Clutter.BUTTON_PRIMARY);
        });
        at(3000, () => {
            entry = walk(Main.uiGroup, a => a instanceof St.Entry);
            button = walk(Main.uiGroup, a => a instanceof St.Button && a.label === 'Rename');
            note(`dialog: entry=${entry?.get_text()} button=${!!button}`);
            entry?.set_text('beta');
        });
        at(3500, () => {
            const hint = label(Main.uiGroup, 'beta is already used.');
            note(`taken refused: ${!!hint && button?.reactive === false}`);
            shot('menu');
            entry?.set_text('gamma');
        });
        at(4000, () => {
            note(`gamma allowed: ${button?.reactive}`);
            shot('after');
            if (button)
                click(0, ...centre(button), Clutter.BUTTON_PRIMARY);
        });
        at(7000, () => {
            note(`card shows: ${nameOf(firstRow())}`);
            shot('done');
        });
    }

    // Fans menu: open the system menu, click the Fans toggle's body (it opens
    // its menu), list the items (active one marked *), then for `drive`:
    // pick Balanced, check the subtitle, and click "Control case fans too…".
    // Volume boost: the real button, clicked with the mouse.
    _volume(at, click, shot) {
        const qs = Main.panel.statusArea.quickSettings;
        const settings = new Gio.Settings({schema_id: 'org.gnome.desktop.sound'});
        const KEY = 'allow-volume-above-100-percent';
        const find = (a, test) => {
            if (test(a))
                return a;
            for (const c of a.get_children()) {
                const r = find(c, test);
                if (r)
                    return r;
            }
            return null;
        };
        const button = () => find(qs.menu.actor, a => a.has_style_class_name?.('beslintu-volume-boost'));
        const slider = () => qs._volumeOutput.quickSettingsItems[0].slider;
        const control = getMixerControl();
        const describe = step => {
            const b = button();
            const vol = control.get_default_sink()?.volume / control.get_vol_max_norm();
            note(`${step}: shown=${!!b?.is_mapped()} checked=${b?.checked} setting=${settings.get_boolean(KEY)} ` +
                `slider max=${slider().maximum_value.toFixed(2)} volume=${vol.toFixed(2)}`);
        };
        const press = () => {
            const b = button(), [x, y] = b.get_transformed_position(), [w, h] = b.get_transformed_size();
            click(0, Math.round(x + w / 2), Math.round(y + h / 2), Clutter.BUTTON_PRIMARY);
        };
        at(0, () => qs.menu.open());
        at(1200, () => { describe('start'); shot('before'); });
        at(1500, press);
        at(2500, () => describe('on'));
        at(2600, () => { slider().value = 1.4; });
        at(3600, () => { describe('dragged'); shot('after'); });
        at(4200, press);
        at(5400, () => { describe('off'); shot('off'); });
        at(5800, () => settings.set_boolean(KEY, true));
        at(6600, () => { describe('from Settings'); shot('done'); });
    }

    // The Quick Menu extension: menu tiles (with an arrow) stay, plain
    // toggles become one row of round icons under them with a hover label,
    // the menu keeps its width and gets shorter, GSConnect is called Devices;
    // turned off, all of it goes back.
    _compact(at, shot) {
        const UUID = 'quick-menu@beslintu.github.io';
        const qs = Main.panel.statusArea.quickSettings;
        const grid = qs.menu._grid;
        // What a desktop has and this session lacks.
        const ind = new SystemIndicator();
        for (const title of ['Wi-Fi', 'Bluetooth', 'Power Mode', 'GSConnect']) {
            const t = new QuickMenuToggle({title, iconName: 'emblem-system-symbolic'});
            t.menu.setHeader('emblem-system-symbolic', title);
            ind.quickSettingsItems.push(t);
        }
        for (const title of ['Night Light', 'Dark Style', 'Airplane Mode'])
            ind.quickSettingsItems.push(new QuickToggle({title, iconName: 'emblem-system-symbolic'}));
        qs.addExternalIndicator(ind);
        const items = () => grid.get_children().filter(c => c.visible && (c instanceof QuickToggle || c instanceof QuickMenuToggle));
        const tiles = () => items().filter(c => c instanceof QuickMenuToggle);
        const icons = () => items().filter(c => c.has_style_class_name('beslintu-compact'));
        const gsc = () => tiles().find(c => c.menu._headerTitle.text === c.title && ['GSConnect', 'Devices'].includes(c.title));
        let width0, height0;
        at(0, () => qs.menu.open());
        at(1200, () => {
            [width0, height0] = [grid.width, grid.height];
            note(`before: tiles=${tiles().length} icons=${icons().length} plain=${items().length - tiles().length}`);
            shot('before');
            Main.extensionManager.enableExtension(UUID);
        });
        at(3000, () => {
            const ic = icons(), tl = tiles();
            note(`compact: ${ic.map(c => c.title).join(', ')}`);
            note(`tiles kept: ${tl.map(c => c.title).join(', ')}`);
            const y = c => Math.round(c.get_transformed_position()[1]);
            const lastTile = Math.max(...tl.map(c => y(c) + c.height));
            note(`round: ${ic.every(c => c.width > 20 && Math.abs(c.width - c.height) <= 1)}`);
            note(`one row: ${new Set(ic.map(y)).size === 1}`);
            note(`under the tiles: ${ic.every(c => y(c) >= lastTile)}`);
            note(`titles hidden: ${ic.every(c => !c._title.get_parent().visible)}`);
            note(`width kept: ${Math.abs(grid.width - width0) <= 1} shorter: ${grid.height < height0}`);
            note(`GSConnect: title=${gsc()?.title} header=${gsc()?.menu._headerTitle.text}`);
            shot('after');
            // One more tile (the Fans menu on a desktop), so the count of
            // tiles is odd here or before: the icons stay on rows of their own.
            const fans = new SystemIndicator();
            fans.quickSettingsItems.push(new QuickMenuToggle({title: 'Fans', iconName: 'emblem-system-symbolic'}));
            qs.addExternalIndicator(fans);
            at(800, () => {
                const ic5 = icons(), last5 = Math.max(...tiles().map(c => y(c) + c.height));
                note(`one more tile: ${tiles().length === tl.length + 1} round: ${ic5.every(c => Math.abs(c.width - c.height) <= 1)} ` +
                    `one row: ${new Set(ic5.map(y)).size === 1} under the tiles: ${ic5.every(c => y(c) >= last5)}`);
                shot('odd');
                fans.quickSettingsItems.forEach(i => i.destroy());
                fans.destroy();
            });
            const b = ic.find(c => c.title === 'Keep awake') ?? ic[0];
            const [x, yy] = b.get_transformed_position();
            const dev = Clutter.get_default_backend().get_default_seat()
                .create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
            at(1400, () => dev.notify_absolute_motion(GLib.get_monotonic_time(), x + b.width / 2, yy + b.height / 2));
            at(2400, () => {
                const ext = Main.extensionManager.lookup(UUID)?.stateObj;
                const l = ext?._label, [lx, ly] = l?.get_transformed_position() ?? [0, 0];
                note(`hover: label=${l?.visible && l.text} above it: ${ly + l.height <= yy && lx <= x + b.width && lx + l.width >= x}`);
                shot('hover');
            });
            at(2800, () => Main.extensionManager.disableExtension(UUID));
            at(4000, () => {
                note(`off: icons=${icons().length} titles shown=${items().every(c => c._title?.get_parent().visible ?? true)} ` +
                    `GSConnect=${gsc()?.title} width kept=${Math.abs(grid.width - width0) <= 1} height back=${Math.abs(grid.height - height0) <= 1}`);
                shot('done');
            });
        });
    }

    // Keep awake: a stand-in session manager on the test's bus records the
    // inhibitors. On, through a lock and unlock, off; quick on-off-on clicks
    // end with one inhibitor; with no session manager the button goes back off.
    _awake(at, click, shot) {
        const qs = Main.panel.statusArea.quickSettings;
        const held = new Set();
        let next = 1;
        const xml = '<node><interface name="org.gnome.SessionManager">' +
            '<method name="Inhibit"><arg type="s" direction="in"/><arg type="u" direction="in"/>' +
            '<arg type="s" direction="in"/><arg type="u" direction="in"/><arg type="u" direction="out"/></method>' +
            '<method name="Uninhibit"><arg type="u" direction="in"/></method></interface></node>';
        const sm = Gio.DBusExportedObject.wrapJSObject(xml, {
            Inhibit(app, xid, reason, flags) {
                note(`Inhibit app=${app} flags=${flags}`);
                held.add(next);
                return next++;
            },
            Uninhibit(cookie) {
                note(`Uninhibit known=${held.delete(cookie)}`);
            },
        });
        sm.export(Gio.DBus.session, '/org/gnome/SessionManager');
        const name = Gio.bus_own_name_on_connection(Gio.DBus.session, 'org.gnome.SessionManager',
            Gio.BusNameOwnerFlags.REPLACE, null, null);
        const find = (a, test) => {
            if (test(a))
                return a;
            for (const c of a.get_children()) {
                const r = find(c, test);
                if (r)
                    return r;
            }
            return null;
        };
        const button = () => find(qs.menu.actor, a => a.has_style_class_name?.('beslintu-keep-awake'));
        const icon = () => find(Main.panel, a => a.has_style_class_name?.('beslintu-keep-awake-icon'));
        const describe = step => {
            const b = button(), i = icon();
            note(`${step}: button=${!!b} checked=${b?.checked} icon=${!!(i?.visible && i.is_mapped())} held=${held.size}`);
        };
        const press = () => {
            const b = button(), [x, y] = b.get_transformed_position(), [w, h] = b.get_transformed_size();
            click(0, Math.round(x + w / 2), Math.round(y + h / 2), Clutter.BUTTON_PRIMARY);
        };
        at(0, () => qs.menu.open());
        at(1200, () => { describe('start'); shot('before'); });
        at(1500, press);
        at(2500, () => { describe('on'); shot('after'); });
        at(2700, () => qs.menu.close());
        at(3000, () => Main.screenShield.lock(false));
        at(5000, () => describe(`locked active=${Main.screenShield.locked}`));
        at(5500, () => Main.screenShield.deactivate(false));
        at(7500, () => describe(`unlocked active=${Main.screenShield.locked}`));
        at(8000, () => qs.menu.open());
        at(9000, press);
        at(10000, () => { describe('off'); shot('off'); });
        at(10500, () => { const b = button(); b.checked = true; b.checked = false; b.checked = true; });
        at(11500, () => describe('on-off-on'));
        at(11700, () => { button().checked = false; });
        at(12500, () => describe('off again'));
        at(12700, () => { Gio.bus_unown_name(name); sm.unexport(); });
        at(13200, press);
        at(14500, () => { describe('no session manager'); shot('done'); });
    }

    // Clipboard history: a picture and three texts copied, then a password
    // manager's copy; Super+V must list the four newest first without the
    // secret. Down + Enter picks the second; Delete and "Clear all" empty it.
    _clipboard(at, shot) {
        const UUID = 'clipboard@beslintu.github.io';
        const clip = St.Clipboard.get_default();
        const CB = St.ClipboardType.CLIPBOARD;
        const kb = Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
        const keys = (...names) => {
            const syms = names.map(n => Clutter[`KEY_${n}`]);
            for (const k of syms)
                kb.notify_keyval(GLib.get_monotonic_time(), k, Clutter.KeyState.PRESSED);
            for (const k of syms.reverse())
                kb.notify_keyval(GLib.get_monotonic_time(), k, Clutter.KeyState.RELEASED);
        };
        const all = (a, test, out = []) => {
            if (test(a) && a.is_mapped())
                out.push(a);
            for (const c of a.get_children())
                all(c, test, out);
            return out;
        };
        const dialog = () => all(Main.layoutManager.modalDialogGroup,
            a => a.has_style_class_name?.('beslintu-clipboard'))[0];
        const rows = () => {
            const d = dialog();
            return d ? all(d, a => a.has_style_class_name?.('bcl-row')).map(r =>
                all(r, a => a instanceof St.Label).map(l => l.text).join(' ')) : null;
        };
        const SECRET = 'hunter2-not-for-history';   // what paste-target.js copies
        const appDone = () => GLib.file_test(`${OUT}/app.txt`, GLib.FileTest.EXISTS);
        const pasted = () => {
            try {
                return new TextDecoder().decode(GLib.file_get_contents(`${OUT}/pasted.txt`)[1]);
            } catch {
                return '';
            }
        };
        const pb = GdkPixbuf.Pixbuf.new(GdkPixbuf.Colorspace.RGB, true, 8, 120, 80);
        pb.fill(0x3584e4ff);
        const [, png] = pb.save_to_bufferv('png', [], []);

        // Super+V still on GNOME's notifications: the grab waits; once they
        // give it up (Beslintu's default does), it is taken.
        const keybindings = new Gio.Settings({schema_id: 'org.gnome.shell.keybindings'});
        const grabbed = () => (Main.extensionManager.lookup(UUID)?.stateObj?._action ?? 0) !== Meta.KeyBindingAction.NONE;
        at(0, () => {
            Main.extensionManager.disableExtension(UUID);
            keybindings.set_strv('toggle-message-tray', ['<Super>v', '<Super>m']);
        });
        at(300, () => Main.extensionManager.enableExtension(UUID));
        at(800, () => note(`shortcut while taken: ${grabbed()}`));
        at(900, () => keybindings.set_strv('toggle-message-tray', ['<Super>m']));
        at(1400, () => note(`shortcut once free: ${grabbed()}`));
        at(1500, () => clip.set_content(CB, 'image/png', new GLib.Bytes(png)));
        at(2000, () => clip.set_text(CB, 'first copy'));
        at(2500, () => clip.set_text(CB, 'second copy\nwith two lines'));
        at(3000, () => clip.set_text(CB, 'third copy'));
        // A password manager's copy, from a real app window that keeps focus.
        at(3300, () => Gio.Subprocess.new(['gjs', '-m',
            `${import.meta.url.replace('file://', '').replace(/[^/]*$/, '')}paste-target.js`],
        Gio.SubprocessFlags.NONE));
        const started = Date.now();
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 200, () => {
            if (!appDone() && Date.now() - started < 15000)
                return true;
            this._clipboardPopup(at, shot, keys, dialog, rows, all, clip, CB, SECRET, pasted, UUID);
            return false;
        });
    }

    _clipboardPopup(at, shot, keys, dialog, rows, all, clip, CB, SECRET, pasted, UUID) {
        note(`app copied: ${GLib.file_test(`${OUT}/app.txt`, GLib.FileTest.EXISTS)}, ` +
            `focus: ${global.display.focus_window?.get_title()}`);
        at(300, () => clip.get_text(CB, (_c, text) => note(`secret on clipboard: ${text === SECRET}`)));
        at(600, () => { shot('before'); keys('Super_L', 'v'); });
        at(1600, () => {
            const r = rows();
            note(`popup: ${r ? r.join(' | ') : 'NOT SHOWN'}`);
            note(`secret listed: ${!!r?.some(t => t.includes('hunter2'))}`);
            shot('after');
        });
        at(1900, () => keys('Down'));
        at(2200, () => keys('Return'));
        at(3200, () => {
            note(`popup after pick: ${dialog() ? 'open' : 'closed'}`);
            clip.get_text(CB, (_c, text) => note(`clipboard=${JSON.stringify(text)}`));
            note(`pasted into the app: ${JSON.stringify(pasted())}`);
        });
        at(3600, () => keys('Super_L', 'v'));
        at(4600, () => note(`reopened: ${rows()?.join(' | ')}`));
        at(4800, () => keys('Delete'));
        at(5400, () => note(`after delete: ${rows()?.join(' | ')}`));
        at(5600, () => {
            const b = all(dialog(), a => a instanceof St.Button && ['Clear all', 'Ryd alle'].includes(a.label))[0];
            note(`clear button: ${b ? 'found' : 'NOT FOUND'}`);
            b?.emit('clicked', 1);
        });
        at(6200, () => { note(`after clear: ${rows()?.join(' | ') || 'empty'}`); shot('cleared'); });
        at(6400, () => keys('Escape'));
        at(7200, () => {
            note(`escape closes: ${!dialog()}`);
            Main.extensionManager.disableExtension(UUID);
        });
        at(8000, () => {
            // Off: Super+V is free again (a grab succeeds).
            const action = global.display.grab_accelerator('<Super>v', Meta.KeyBindingFlags.NONE);
            note(`off: shortcut released: ${action !== Meta.KeyBindingAction.NONE}`);
            if (action !== Meta.KeyBindingAction.NONE)
                global.display.ungrab_accelerator(action);
            shot('done');
        });
    }

    _starting(at, shot) {
        // The Windows-programs loading indicator (spec 028).
        const dir = GLib.build_filenamev([GLib.get_user_runtime_dir(), 'beslintu-windows', 'starting']);
        GLib.mkdir_with_parents(dir, 0o700);
        const me = new Gio.Credentials().get_unix_pid();
        const file = GLib.build_filenamev([dir, String(me)]);
        const ext = () => Main.extensionManager.lookup('windows-starting@beslintu.github.io')?.stateObj;
        const state = () => `shown=${ext()._button.visible}`;
        at(2000, () => GLib.file_set_contents(file, JSON.stringify({pid: me, name: 'Test Setup.exe',
            classes: ['test setup.exe', 'org.beslintu.TestStarting'], started: Math.floor(Date.now() / 1000)})));
        at(3500, () => {
            note(`while starting: ${state()} label=${ext()._label.text}`);
            shot('starting');
            GLib.spawn_async(null, ['gjs', '-c', "imports.gi.versions.Gtk = '4.0'; const {Gtk} = imports.gi; " +
                "const app = new Gtk.Application({application_id: 'org.beslintu.TestStarting'}); " +
                "app.connect('activate', () => new Gtk.Window({application: app, title: 'test setup'}).present()); app.run([]);"],
            null, GLib.SpawnFlags.SEARCH_PATH, null);
        });
        at(8000, () => note(`its window appeared: ${state()} file gone=${!GLib.file_test(file, GLib.FileTest.EXISTS)}`));
        const dead = GLib.build_filenamev([dir, '999999']);
        at(8500, () => GLib.file_set_contents(dead, JSON.stringify({pid: 999999, name: 'Gone.exe', classes: ['gone.exe'], started: Math.floor(Date.now() / 1000)})));
        at(10000, () => {
            note(`a dead program's file: ${state()} file gone=${!GLib.file_test(dead, GLib.FileTest.EXISTS)}`);
            shot('after');
            shot('done');
        });
    }

    _watch(at, shot) {
        // The Proton watch: the icon stays centred in its button whatever the dot shows.
        const ext = Main.extensionManager.lookup('proton-watch@beslintu.github.io')?.stateObj;
        const steps = [['ok', {level: 'ok', pinned: 'GE-Proton11-19', newest: 'GE-Proton11-19', behind: 0}],
            ['red', {level: 'red', pinned: 'GE-Proton11-17', newest: 'GE-Proton11-19', behind: 2,
                reasons: ["GE's Wayland patches changed (16 files)"],
                releases: [{tag: 'GE-Proton11-19', date: '2026-12-14', url: 'https://example.org', notes: 'Notes'}]}],
            ['amber', {level: 'amber', pinned: 'GE-Proton11-16', newest: 'GE-Proton11-19', behind: 3, reasons: ['3 GE releases behind']}]];
        steps.forEach(([name, r], i) => {
            at(2000 + i * 1000, () => ext._show(r));
            at(2000 + i * 1000 + 500, () => {
                const button = ext._button, icon = button.get_first_child().get_first_child();
                // Laid-out boxes (the panel isn't on screen in the overview).
                const box = button.get_first_child(), b = box.allocation, c = icon.allocation;
                const off = Math.round((b.x1 + (c.x1 + c.x2) / 2) - button.allocation.get_width() / 2);
                note(`${name}: button ${button.allocation.get_width()} px, icon ${c.get_width()} px`);
                note(`${name}: dot=${ext._dot.style_class.split(' ').pop()} icon off centre by ${Math.abs(off) <= 1 ? 'at most 1' : off} px`);
                shot(name);
            });
        });
        at(2000 + steps.length * 1000 + 500, () => { ext._button.menu.open(); });
        at(2000 + steps.length * 1000 + 1500, () => { shot('after'); shot('done'); });
    }

    _names(at, shot) {
        const display = Main.overview._overview.controls.appDisplay;
        const box = a => {
            const [x, y] = a.get_transformed_position(), [w, h] = a.get_transformed_size();
            return {x, y, x2: x + w, y2: y + h};
        };
        const report = (step, items) => {
            items = items.filter(i => i.is_mapped() && i.icon?.label);
            const text = i => i.icon.label.clutter_text;
            const cut = items.filter(i => text(i).get_layout().is_ellipsized()).map(i => text(i).text);
            const hits = [];
            for (const i of items) {
                const l = box(i.icon.label);
                for (const o of items) {
                    const b = box(o.icon.icon);
                    if (o !== i && l.x < b.x2 && b.x < l.x2 && l.y < b.y2 && b.y < l.y2)
                        hits.push(text(i).text);
                }
            }
            const most = Math.max(...items.map(i => text(i).get_layout().get_line_count()));
            // A line that starts in the middle of a word.
            const split = items.filter(i => text(i).get_layout().get_lines_readonly().some(l =>
                l.start_index > 0 && !/[ -]/.test(new TextDecoder().decode(new TextEncoder().encode(text(i).text).slice(l.start_index - 1, l.start_index)))));
            note(`${step} split words: ${split.map(i => text(i).text).join(', ') || 'none'}`);
            note(`${step} most lines: ${most}, icon ${items[0]?.icon.iconSize}`);
            note(`${step}: ${items.length} names, cut: ${cut.join(', ') || 'none'}, overlapping: ${hits.join(', ') || 'none'}`);
        };
        const folder = () => display.getAllItems().find(i => i.view);
        at(0, () => Main.overview.showApps());
        at(2000, () => { report('grid', display.getAllItems()); shot('before'); });
        at(2600, () => folder().open());
        at(4000, () => { report('folder', folder().view.getAllItems()); shot('after'); });
        at(4600, () => folder()._dialog.popdown());
        at(5400, () => { Main.overview.searchEntry.text = 'office'; });
        at(8000, () => {
            const found = [], walk = a => { if (a.app && a.icon) found.push(a); a.get_children().forEach(walk); };
            walk(Main.overview._overview.controls._searchController._searchResults);
            report('search', found); shot('search');
        });
        at(8600, () => {
            Main.overview.searchEntry.text = '';
            Main.extensionManager.disableExtension('full-names@beslintu.github.io');
        });
        at(10000, () => {
            note(`off: GNOME's one-line names back: ${display.getAllItems().every(i => !i.icon.label.clutter_text.line_wrap)}`);
            shot('done');
        });
    }

    _fans(at, click, shot, drive) {
        const qs = Main.panel.statusArea.quickSettings;
        const walk = (a, test) => {
            if (test(a) && a.is_mapped())
                return a;
            for (const c of a.get_children()) {
                const r = walk(c, test);
                if (r)
                    return r;
            }
            return null;
        };
        const centre = a => {
            const [x, y] = a.get_transformed_position(), [w, h] = a.get_transformed_size();
            return [Math.round(x + w / 2), Math.round(y + h / 2)];
        };
        const toggle = () => walk(Main.uiGroup, a => a.has_style_class_name?.('beslintu-fans'));
        const all = (a, test, out = []) => {
            if (test(a) && a.is_mapped())
                out.push(a);
            for (const c of a.get_children())
                all(c, test, out);
            return out;
        };
        const items = () => {
            const menu = toggle()?.menu;
            if (!menu?.isOpen)
                return 'menu not open';
            return menu._getMenuItems().filter(i => i.label?.text)
                .map(i => i.label.text + (i._ornament === 2 ? '*' : '')).join(', ');   // 2: Ornament.CHECK
        };
        // In the Fans menu only: Power Mode's subtitle also reads "Balanced".
        const label = text => toggle()?.menu.isOpen
            ? walk(toggle().menu.box, a => a instanceof St.Label && a.text === text) : null;
        const clickLabel = text => {
            const l = label(text);
            note(`${text}: ${l ? 'found' : 'NOT FOUND'}`);
            if (l)
                click(0, ...centre(l), Clutter.BUTTON_PRIMARY);
        };
        const describe = () => {
            const t = toggle();
            note(`fans toggle: visible=${!!t} subtitle=${t?.subtitle} checked=${t?.checked}`);
        };
        at(0, () => qs.menu.open());
        at(1000, () => { describe(); shot('before'); });
        at(1200, () => {
            const t = toggle();
            // The toggle's body, left of its arrow button.
            if (t) {
                const [x, y] = t.get_transformed_position(), [, h] = t.get_transformed_size();
                click(0, Math.round(x + 40), Math.round(y + h / 2), Clutter.BUTTON_PRIMARY);
            }
        });
        at(2200, () => { note(`menu items: ${items()}`); shot('menu'); });
        if (!drive) {
            at(2600, () => shot('after'));
            at(3000, () => shot('done'));
            return;
        }
        at(2600, () => clickLabel('Balanced'));
        at(4500, () => {
            note(`after switch: subtitle=${toggle()?.subtitle ?? 'NOT SHOWN'}`);
            if (!qs.menu.isOpen)
                qs.menu.open();
        });
        at(5300, () => {
            const t = toggle();
            if (t && !t.menu.isOpen)
                t.menu.open();
        });
        at(6100, () => { note(`menu items: ${items()}`); shot('after'); });
        at(6500, () => clickLabel('Control case fans too…'));
        at(7500, () => shot('done'));
    }

    // Living wallpaper (spec 020): the still picture first, then the same
    // screen as the corona starts (must match), two frames later (must
    // differ around the sun, the black disc staying black), then another
    // wallpaper (the layer must go) and back.
    _wallpaper(at, shot) {
        const UUID = 'living-wallpaper@beslintu.github.io';
        const ext = Main.extensionManager.lookup(UUID)?.stateObj;
        const layers = () => Main.layoutManager._backgroundGroup.get_children()
            .filter(c => c.name === 'beslintu-living-wallpaper');
        const bg = new Gio.Settings({schema_id: 'org.gnome.desktop.background'});
        const read = name => {
            const pb = GdkPixbuf.Pixbuf.new_from_file(`${OUT}/${name}.png`);
            return {w: pb.get_width(), h: pb.get_height(), rs: pb.get_rowstride(), n: pb.get_n_channels(),
                px: pb.read_pixel_bytes().toArray()};
        };
        const at_ = (im, x, y) => {
            const i = Math.round(y) * im.rs + Math.round(x) * im.n;
            return [im.px[i], im.px[i + 1], im.px[i + 2]];
        };
        const diff = (a, b, box, d = 8) => {
            let n = 0;
            for (let y = Math.max(0, box.y); y < Math.min(a.h, box.y + box.h); y++)
                for (let x = Math.max(0, box.x); x < Math.min(a.w, box.x + box.w); x++) {
                    const p = at_(a, x, y), q = at_(b, x, y);
                    if (Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])) > d)
                        n++;
                }
            return n;
        };
        let sun = null, starBoxes = [], boxesA = [], boxesB = [];
        // a star picture's square on the screen, or null while hidden (ticket
        // 09: the star pictures drift; the sky pictures stay put)
        const boxOf = a => a && a.visible ? {x: Math.floor(a.get_parent().x + a.x), y: Math.floor(a.get_parent().y + a.y),
            w: Math.ceil(a.width) + 1, h: Math.ceil(a.height) + 1, cx: a.get_parent().x + a.x + a.width / 2, cy: a.get_parent().y + a.y + a.height / 2} : null;
        const peak = (im, bx) => {
            let best = [-1, 0, 0];
            for (let y = bx.y + bx.h * 0.3; y < bx.y + bx.h * 0.7; y++)
                for (let x = bx.x + bx.w * 0.3; x < bx.x + bx.w * 0.7; x++) {
                    const [r, g, b_] = at_(im, x, y), v = r + g + b_;
                    if (v > best[0])
                        best = [v, Math.round(x), Math.round(y)];
                }
            return best;
        };
        const scr = Main.layoutManager.primaryMonitor;
        const offSun = bx => bx && bx.x >= 0 && bx.y > Main.panel.height && bx.x + bx.w < scr.width && bx.y + bx.h < scr.height &&
            !(bx.x + bx.w > sun.box.x && bx.x < sun.box.x + sun.box.w && bx.y + bx.h > sun.box.y && bx.y < sun.box.y + sun.box.h);
        const spriteBoxes = () => (ext._layers[0]?.stars ?? []).map(st => boxOf(st.sprite));
        note(`extension loaded: ${!!ext}`);
        note(`layers: ${layers().length} for ${Main.layoutManager.monitors.length} screen(s)`);
        const group = Main.layoutManager._backgroundGroup.get_children();
        const bgIndex = Math.max(...group.map((c, i) => c instanceof Meta.BackgroundActor ? i : -1));
        note(`layer just above the background: ${layers().length > 0 && group.indexOf(layers()[0]) === bgIndex + 1}`);
        // the still picture: extension off
        at(0, () => ext.disable());
        at(1500, () => shot('still'));
        // shot in the same moment as enable(): the first frame (t = 0), before
        // the fade-in's first step, however busy the machine is
        at(2500, () => {
            ext.enable();
            const copy = ext._layers[0]?.copies[0];
            // where the actors were put (not laid out yet in this moment)
            const lay = ext._layers[0]?.layer;
            starBoxes = (ext._layers[0]?.stars ?? []).map(st => boxOf(st.dark)).filter(b => b);
            if (copy) {
                const [x, y] = [lay.x + copy.x, lay.y + copy.y], w = copy.width;
                sun = {cx: x + w / 2, cy: y + w / 2, r: w * ext._info.disc[2] / ext._info.size,
                    box: {x: Math.floor(x), y: Math.floor(y), w: Math.ceil(w), h: Math.ceil(w)}};
            }
            shot('start');
        });
        at(7000, () => { boxesA = spriteBoxes(); shot('a'); });
        at(10000, () => { boxesB = spriteBoxes(); shot('b'); });
        // the ring round the disc ripples (round 3): between shots a and b the
        // thin band just outside the disc's edge changes, where the corona's
        // turning copies are see-through, so only the ring can change it; the
        // disc stays a circle (black just inside its edge, bright just outside)
        at(10400, () => {
            const e = live(), l = e?._layers[0];
            if (!l) {
                note('ring bends: false (no layer)');
                return;
            }
            const c = l.copies[0], cx = c.x + c.width / 2, cy = c.y + c.height / 2;
            const R = e._info.disc[2] * c.width / e._info.size;
            const A = read('a'), B = read('b');
            let band = 0, moved = 0, lit = 0, dark = 0;
            for (let y = Math.floor(cy - 1.1 * R); y < cy + 1.1 * R; y++)
                for (let x = Math.floor(cx - 1.1 * R); x < cx + 1.1 * R; x++) {
                    const r = Math.hypot(x - cx, y - cy) / R;
                    if (y <= Main.panel.height || x < 0 || y >= A.h || x >= A.w)
                        continue;
                    const lum = Math.max(...at_(B, x, y));
                    if (r < 0.95 && lum > 40)
                        lit++;
                    if (r > 1.02 && r < 1.04 && lum < 60)
                        dark++;
                    if (r < 1.0 || r > 1.12)
                        continue;
                    band++;
                    const p = at_(A, x, y), q = at_(B, x, y);
                    if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 30)
                        moved++;
                }
            note(`  ring: ${moved} of ${band} px round the disc's edge changed, effect ${!!l.rim}`);
            note(`  disc: ${lit} px lit just inside its edge, ${dark} dark just outside`);
            note(`ring bends: ${!!l.rim && moved > band * 0.05}`);
            note(`the disc stays a circle: ${lit === 0 && dark === 0}`);
        });
        at(10500, () => {
            const still = read('still'), start = read('start'), a = read('a'), b = read('b');
            const all = {x: 0, y: 0, w: still.w, h: still.h};
            note(`start matches the still picture: ${diff(still, start, all, 3) === 0}`);
            // round 2 (ticket 08): clearly livelier than round 1's 60°/min,
            // which changed about 7400 px of this square between a and b
            const coronaMoved = diff(a, b, sun.box);
            note(`  corona changed ${coronaMoved} px in ${JSON.stringify(sun.box)}`);
            note(`corona moves: ${coronaMoved > 300}`);
            note(`corona livelier than round 1: ${coronaMoved > 13000}`);
            // nothing changes outside the sun's square and the stars' squares
            // (below the top bar, whose clock may tick over meanwhile)
            let outside = 0;
            // the sun's square and the stars' squares (where they were and
            // where they are now), marked once
            const skip = new Uint8Array(still.w * still.h);
            for (const bx of [sun.box, ...starBoxes, ...boxesB.filter(q => q)])
                for (let y = Math.max(0, bx.y); y < Math.min(still.h, bx.y + bx.h); y++)
                    skip.fill(1, y * still.w + Math.max(0, bx.x), y * still.w + Math.min(still.w, bx.x + bx.w));
            for (let y = Main.panel.height + 1; y < still.h; y++)
                for (let x = 0; x < still.w; x++) {
                    if (skip[y * still.w + x])
                        continue;
                    const p = at_(still, x, y), q = at_(b, x, y);
                    if (Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])) > 3) {
                        if (outside < 8)
                            note(`  changed at ${x},${y}: ${p} -> ${q}`);
                        outside++;
                    }
                }
            note(`outside the sun and the stars unchanged: ${outside === 0}${outside ? ` (${outside} px)` : ''}`);
            // the stars twinkle in place: their brightness changes over 3 s,
            // their brightest point stays where it is
            // the stars twinkle and drift: the brightness at each star changes
            // over 3 s, and its brightest point is where its picture is now
            const visible = boxesB.map((bx, i) => [boxesA[i], bx]).filter(([p, q]) => offSun(p) && offSun(q));
            let changed = 0, off = 0;
            for (const [ba, bb] of visible) {
                const p0 = peak(a, ba), p1 = peak(b, bb);
                if (Math.abs(p0[0] - p1[0]) > 18)
                    changed++;
                if (Math.hypot(p1[1] - bb.cx, p1[2] - bb.cy) > 2) {
                    if (off < 6)
                        note(`  star at ${bb.cx.toFixed(1)},${bb.cy.toFixed(1)} w ${bb.w}: brightest ${p1[0]} at ${p1[1]},${p1[2]}`);
                    off++;
                }
            }
            note(`stars: ${visible.length} on screen, ${changed} changed brightness, ${off} not where their picture is`);
            note(`stars twinkle: ${visible.length > 50 && changed > visible.length / 5}`);
            // a faded star's brightest pixel can be a faint neighbour's
            note(`stars are drawn where they drift to: ${off <= visible.length / 20}`);
            let black = true;
            for (const im of [a, b])
                for (let y = sun.cy - sun.r * 0.9; y < sun.cy + sun.r * 0.9; y += 2)
                    for (let x = sun.cx - sun.r * 0.9; x < sun.cx + sun.r * 0.9; x += 2)
                        if (Math.hypot(x - sun.cx, y - sun.cy) < sun.r * 0.9 && Math.max(...at_(im, x, y)) > 16)
                            black = false;
            note(`disc stays black: ${black}`);
            bg.set_string('picture-uri', 'file:///usr/share/backgrounds/warty-final-ubuntu.png');
            bg.set_string('picture-uri-dark', 'file:///usr/share/backgrounds/warty-final-ubuntu.png');
        });
        at(11500, () => { note(`other wallpaper, layers: ${layers().length}`); shot('after'); });
        // the same picture in another file (like the owner's own copy) counts
        at(12000, () => {
            const copy = `${GLib.get_user_runtime_dir()}/my-eclipse.jpg`;
            Gio.File.new_for_path('/usr/share/backgrounds/beslintu/beslintu-eclipse.jpg')
                .copy(Gio.File.new_for_path(copy), Gio.FileCopyFlags.OVERWRITE, null, null);
            bg.set_string('picture-uri', `file://${copy}`);
            bg.set_string('picture-uri-dark', `file://${copy}`);
        });
        at(14000, () => {
            note(`same picture in another file, layers: ${layers().length}`);
        });
        at(14500, () => {
            bg.reset('picture-uri');
            bg.reset('picture-uri-dark');
        });
        at(15500, () => note(`eclipse again, layers: ${layers().length}`));
        // spec 030: the Wallpaper tile. Off removes the layer, Fast brings it
        // back; a step picked by the user also ends the cost check.
        const ws = new Gio.Settings({schema_id: 'org.gnome.shell.extensions.beslintu-wallpaper'});
        const tileText = () => {
            const t = Main.extensionManager.lookup(UUID)?.stateObj?._toggle;
            return t ? `${t.visible ? 'shown' : 'hidden'}, ${t.checked ? 'lit' : 'dark'}, ${t.subtitle}` : 'none';
        };
        at(15550, () => note(`tile before a choice: ${tileText()}`));
        at(15560, () => ws.set_string('mode', 'off'));
        at(15700, () => note(`tile Off: ${tileText()}, layers: ${layers().length}`));
        at(15710, () => ws.set_string('mode', 'fast'));
        at(15850, () => note(`tile Fast: ${tileText()}, layers: ${layers().length}`));
        at(15860, () => ws.set_string('mode', 'normal'));
        // Nobody can see it: a maximized window, the overview, the lock screen
        // stop it (no timer, the corona stands still); afterwards it runs again,
        // carrying on from where it stopped.
        const live = () => Main.extensionManager.lookup(UUID)?.stateObj;
        const angle = () => live()?._layers[0]?.copies[0]?.rotation_angle_z ?? null;
        const check = (what, wantRunning, extra = '') => {
            const a0 = angle();
            at(700, () => {
                const moved = angle() !== a0, timer = !!live()?._timer;
                const ok = wantRunning ? moved && timer : !moved && !timer;
                note(`${what}: ${ok ? (wantRunning ? 'runs' : 'stopped') : `WRONG (timer ${timer}, moved ${moved})`}${extra}`);
            });
        };
        const cover = () => global.get_window_actors().map(a => a.meta_window)
            .find(w => w?.get_title() === 'Wallpaper cover');
        let before;
        at(16000, () => check('empty desktop', true));
        at(11000, () => Gio.Subprocess.new(['gjs', '-m',
            `${import.meta.url.replace('file://', '').replace(/[^/]*$/, '')}window-target.js`], Gio.SubprocessFlags.NONE));
        at(19000, () => note(`cover window: ${!!cover()}`));
        at(19100, () => check('normal-size window', true));
        at(20000, () => { before = angle(); cover()?.maximize(); });
        at(21000, () => check('maximized window', false));
        at(22000, () => cover()?.unmaximize());
        at(23000, () => {
            const jump = Math.abs(angle() - before);
            note(`resumes without a jump: ${jump < 5}`);
            check('window back to normal size', true);
        });
        at(24000, () => cover()?.delete(global.get_current_time()));
        // the overview shows the wallpaper (in each workspace), so it runs
        // there, with a live copy of the layer over the overview's background
        const copies = root => {
            const out = [];
            const walk = a => (a.name === 'beslintu-living-wallpaper-copy' ? out.push(a) : a.get_children().forEach(walk));
            walk(root);
            return out;
        };
        at(25000, () => Main.overview.show());
        at(26500, () => check('overview', true));
        at(27300, () => note(`overview has a live copy: ${copies(Main.layoutManager.overviewGroup)
            .some(c => c.source?.name === 'beslintu-living-wallpaper' && c.mapped)}`));
        at(27350, () => shot('overview'));
        at(27500, () => Main.overview.hide());
        at(29000, () => check('overview closed', true));
        at(30000, () => Main.screenShield.lock(false));
        at(32500, () => {
            const timer = !!live()?._timer, shown = layers().some(l => l.visible && l.mapped);
            note(`lock screen: ${!timer && !shown ? 'stopped' : `WRONG (timer ${timer}, shown ${shown})`}`);
        });
        at(33000, () => Main.screenShield.deactivate(false));
        at(36000, () => check('unlocked', true));
        // A shooting star, started by the debug hook: drawn in open sky at
        // 30 frames a second, then gone and back to 10.
        let ev = null;
        at(37000, () => shot('premeteor'));
        at(37600, () => {
            note(`debug hook starts a shooting star: ${live()?.startEvent('meteor') === true}`);
            ev = live()?._event;
            note(`frame rate while it flies: ${live()?._rate}`);
        });
        at(38100, () => shot('meteor'));
        at(38700, () => import(`file://${live().path}/motion.js`).then(M => {
            const pre = read('premeteor'), now = read('meteor');
            // where the streak was when shot (about 500 ms in): pixels that got brighter there
            const p = ev.path;
            let lit = 0, wrong = 0;
            for (let y = 0; y < now.h; y++)
                for (let x = 0; x < now.w; x++) {
                    const a = at_(pre, x, y), b_ = at_(now, x, y);
                    // near the streak's line (not a star twinkling elsewhere)
                    const along = (x - p.x) * Math.cos(p.angle) + (y - p.y) * Math.sin(p.angle);
                    const across = Math.abs(-(x - p.x) * Math.sin(p.angle) + (y - p.y) * Math.cos(p.angle));
                    if (across > 5 || along < -p.len - 5 || along > p.dist + 5)
                        continue;
                    if (b_[0] + b_[1] + b_[2] - a[0] - a[1] - a[2] > 60) {
                        lit++;
                        if (!M.inSky(ev.sky, x, y, 0))
                            wrong++;
                    }
                }
            note(`shooting star seen: ${lit > 15} (${lit} px brighter, path from ${Math.round(p.x)},${Math.round(p.y)} at ${Math.round(p.angle * 180 / Math.PI)} deg)`);
            note(`shooting star only in open sky: ${wrong === 0}`);
        }).catch(e => note(`ERROR ${e}`)));
        at(40000, () => note(`after it: event ${live()?._event ? 'still on' : 'gone'}, frame rate ${live()?._rate}`));
        // The far-away ship and the nova (ticket 05), started by the debug
        // hook: each seen in open sky; the ship looks the same at two
        // moments once faded in (nothing on it blinks).
        // the stars drift between two shots (since round 3 several px a
        // second): the squares of the stars in either shot, left out
        const starsAt = {};
        const isStar = (x, y, names) => names.some(k => (starsAt[k] ?? []).some(b => b && x >= b.x - 1 && y >= b.y - 1 && x <= b.x + b.w && y <= b.y + b.h));
        const changes = (pre, im, box, M, sk, names = []) => {
            let n = 0, sum = 0, wrong = 0;
            for (let y = Math.max(Main.panel.height + 1, Math.floor(box.y)); y < Math.min(im.h, box.y + box.h); y++)
                for (let x = Math.max(0, Math.floor(box.x)); x < Math.min(im.w, box.x + box.w); x++) {
                    const a = at_(pre, x, y), b_ = at_(im, x, y);
                    const d = Math.abs(b_[0] - a[0]) + Math.abs(b_[1] - a[1]) + Math.abs(b_[2] - a[2]);
                    if (d > 30 && !isStar(x, y, names)) {
                        n++;
                        sum += d;
                        if (!M.inSky(sk, x, y, 0))
                            wrong++;
                    }
                }
            return {n, sum, wrong};
        };
        const shipBox = () => {
            const a = live()._event.actor, [x, y] = [a.x, a.y];
            return {x: x - 4, y: y - 4, w: a.width + 8, h: a.height + 8};
        };
        let boxes = {};
        at(40300, () => { starsAt.preship = spriteBoxes(); shot('preship'); });
        at(40500, () => {
            note(`debug hook starts a ship: ${live()?.startEvent('ship') === true}`);
            note(`frame rate while it drifts: ${live()?._rate}`);
        });
        at(47000, () => { boxes.ship1 = shipBox(); starsAt.ship1 = spriteBoxes(); shot('ship1'); });
        at(50000, () => { boxes.ship2 = shipBox(); starsAt.ship2 = spriteBoxes(); shot('ship2'); });
        at(50800, () => import(`file://${live().path}/motion.js`).then(M => {
            const pre = read('preship'), sk = live()._event.sky;
            const c1 = changes(pre, read('ship1'), boxes.ship1, M, sk, ['preship', 'ship1']), c2 = changes(pre, read('ship2'), boxes.ship2, M, sk, ['preship', 'ship2']);
            note(`ship seen: ${c1.n > 10 && c2.n > 10} (${c1.n} and ${c2.n} px at ${Math.round(boxes.ship1.x)},${Math.round(boxes.ship1.y)} and ${Math.round(boxes.ship2.x)},${Math.round(boxes.ship2.y)})`);
            note(`ship only in open sky: ${c1.wrong === 0 && c2.wrong === 0}`);
            // how bright its pixels are on average: the stars it passes (left
            // out) and the top bar may hide a different part of it each time
            const ratio = (c2.sum / Math.max(1, c2.n)) / Math.max(1, c1.sum / Math.max(1, c1.n));
            note(`ship steady (no blinking): ${ratio > 0.75 && ratio < 1.33} (${ratio.toFixed(2)})`);
        }).catch(e => note(`ERROR ${e}`)));
        // The reactions (ticket 10): each shown star, how far its picture is
        // from its place on its path, and how far that place is from (x, y);
        // how much brighter its extra light is than its twinkle alone.
        const onPath = (M, x, y) => {
            const e = live(), l = e._layers[0];
            return l.stars.filter(st => st.sprite.visible && st.sprite.opacity > 0).map(st => {
                const a = M.starAt(st.arc, e._info.disc, e._stars.ridge, l.t, e._info.image);
                const b = M.starBox(l.monitor, e._info.image, [a.x, a.y], e._stars.cell);
                const cx = b.x + b.size / 2, cy = b.y + b.size / 2;
                return {off: Math.hypot(st.sprite.x + st.sprite.width / 2 - cx, st.sprite.y + st.sprite.height / 2 - cy),
                    dist: Math.hypot(cx - x, cy - y),
                    lit: st.glow.opacity - Math.round(255 * Math.min(1, M.twinkle(l.t, st.star).bright / 255) * a.fade)};
            });
        };
        const lit = [];
        let novaAt = null;
        at(51500, () => {
            note(`debug hook starts a nova: ${live()?.startEvent('nova') === true}`);
            novaAt = live()?._event?.at;
        });
        at(51800, () => shot('prenova'));
        at(55200, () => { note(`frame rate during the nova: ${live()?._rate}`); shot('nova'); });
        for (const when of [54800, 55400, 56000, 56600])
            at(when, () => import(`file://${live().path}/motion.js`).then(M => {
                const ev = live()?._event;
                if (ev?.kind === 'nova')
                    lit.push(...onPath(M, ev.react.x, ev.react.y).filter(q => q.dist > 10 && q.dist < 200 && q.lit > 20));
            }).catch(e => note(`ERROR ${e}`)));
        at(56800, () => note(`stars round a nova brighten after its flash: ${lit.length > 0} (${lit.length} seen)`));
        at(56000, () => import(`file://${live().path}/motion.js`).then(M => {
            const sk = live()._event.sky, R = M.NOVA_R;
            const c = changes(read('prenova'), read('nova'), {x: novaAt[0] - R, y: novaAt[1] - R, w: 2 * R, h: 2 * R}, M, sk);
            note(`nova seen: ${c.n > 30} (${c.n} px at ${Math.round(novaAt[0])},${Math.round(novaAt[1])})`);
            note(`nova only in open sky: ${c.wrong === 0}`);
        }).catch(e => note(`ERROR ${e}`)));
        // The black hole (ticket 06), through the debug hook, partway
        // through its 50 s: forming (8 s), full (25 s), full without the
        // bending (the lens effect forced off), and gone after its end.
        const holes = {};
        const lum = (im, x, y) => { const c = at_(im, x, y); return c[0] + c[1] + c[2]; };
        at(57000, () => live()?._event && live()._end());
        let preBoxes = [];
        at(57400, () => { preBoxes = spriteBoxes(); shot('prehole'); });
        const startHole = (name, opts, when) => {
            at(when, () => {
                const ok = live()?.startEvent('hole', typeof opts === 'function' ? opts() : opts) === true;
                holes[name] = {ok, plan: live()?._event?.plan, sky: live()?._event?.sky, lens: live()?._event?.lens};
            });
            at(when + 600, () => { holes[name].boxes = spriteBoxes(); shot(`hole-${name}`); });
            if (name === 'full')
                at(when + 700, () => import(`file://${live().path}/motion.js`).then(M => {
                    const {x, y, L} = holes.full.plan, near = onPath(M, x, y).filter(q => q.dist < 3 * L);
                    const moved = near.filter(q => q.off > 1).length;
                    note(`  stars round the black hole: ${near.length}, ${moved} off their paths`);
                    note(`stars near a black hole are off their paths in its middle: ${near.length > 0 && moved >= near.length / 2}`);
                }).catch(e => note(`ERROR ${e}`)));
        };
        startHole('forming', {at: 8000}, 57600);
        startHole('full', {at: 25000}, 58800);
        startHole('flat', () => ({at: 25000, lens: false, plan: holes.full.plan}), 60000);
        at(61200, () => { live()?.startEvent('hole', {at: 49800}); });
        at(61900, () => note(`black hole gone after its end: ${!live()?._event && !layers()[0]?.get_children().some(c => c.width > 60 && c.width < 150 && c.height === c.width)}`));
        at(62000, () => import(`file://${live().path}/motion.js`).then(M => {
            const all = onPath(M, 0, 0), off = all.filter(q => q.off > 0.5).length;
            note(`  after the black hole: ${off} of ${all.length} stars off their paths`);
            note(`stars back on their paths after a black hole: ${all.length > 50 && off === 0}`);
        }).catch(e => note(`ERROR ${e}`)));
        at(62500, () => import(`file://${live().path}/motion.js`).then(M => {
            const pre = read('prehole');
            // bending: changes against `ref` away from the disc's band and its
            // shadow, where only the bent stars can differ
            const bending = (im, ref, h) => {
                const {x, y, R, L} = h.plan;
                let n = 0;
                for (let yy = Math.floor(y - L); yy < y + L; yy++)
                    for (let xx = Math.floor(x - L); xx < x + L; xx++) {
                        if (xx < 0 || yy < 0 || xx >= im.w || yy >= im.h)
                            continue;
                        const r = Math.hypot(xx - x, yy - y);
                        const v = Math.abs(-(xx - x) * Math.sin(h.plan.tilt) + (yy - y) * Math.cos(h.plan.tilt));
                        if (r > 2 * R && r < 0.9 * L && v > 1.2 * R && Math.abs(lum(im, xx, yy) - lum(ref, xx, yy)) > 20)
                            n++;
                    }
                return n;
            };
            const look = name => {
                const h = holes[name], im = read(`hole-${name}`), {x, y, R, L} = h.plan;
                // the shadow: dark in the middle
                const dark = Math.max(...at_(im, x, y)) < 24;
                // the disc and bands: much brighter pixels near the shadow
                let bright = 0, bent = 0, outSky = 0;
                for (let yy = Math.floor(y - L); yy < y + L; yy++)
                    for (let xx = Math.floor(x - L); xx < x + L; xx++) {
                        if (xx < 0 || yy < 0 || xx >= im.w || yy >= im.h)
                            continue;
                        const d = lum(im, xx, yy) - lum(pre, xx, yy), r = Math.hypot(xx - x, yy - y);
                        // the stars drift meanwhile (some in the sun's glare): their squares left out
                        const star = [...preBoxes, ...(h.boxes ?? [])].some(b => b && xx >= b.x - 1 && yy >= b.y - 1 && xx <= b.x + b.w && yy <= b.y + b.h);
                        // and the corona, which swells since round 3, its copies up to 1.08 x
                        const corona = Math.hypot(xx - h.sky.sun.x, yy - h.sky.sun.y) < live()._layers[0].copies[0].width / 2 * 1.08;
                        if (Math.abs(d) > 30 && !star && !corona && !M.inSky(h.sky, xx, yy, 0))
                            outSky++;
                        if (d > 60 && r < 5 * R)
                            bright++;
                    }
                return {dark, bright, outSky, lens: h.lens, ok: h.ok};
            };
            const f = look('forming'), u = look('full'), n = look('flat');
            // forming: the glow is still too faint to count; full vs flat: the same spot, only the lens differs
            f.bent = bending(read('hole-forming'), pre, holes.forming);
            u.bent = bending(read('hole-full'), read('hole-flat'), holes.full);
            n.bent = 0;
            note(`debug hook starts a black hole: ${f.ok && u.ok && n.ok}`);
            for (const k of ['forming', 'full'])
                note(`  ${k} at ${Math.round(holes[k].plan.x)},${Math.round(holes[k].plan.y)} R ${holes[k].plan.R.toFixed(1)}`);
            note(`black hole forming: shadow ${f.dark}, bending ${f.bent} px, disc ${f.bright} px`);
            note(`black hole full: shadow ${u.dark}, bending ${u.bent} px, disc ${u.bright} px`);
            note(`black hole without the lens: lens ${n.lens}, shadow ${n.dark}, disc ${n.bright} px`);
            // a black hole forming over a sparse patch of sky bends only a
            // few stars (15 px seen); none bent would fail
            note(`black hole forms: ${f.dark && f.bent > 5 && f.bright < u.bright}`);
            note(`black hole full: ${u.lens && u.dark && u.bright > 40 && u.bent > 15}`);
            note(`black hole shows without the lens: ${!n.lens && n.dark && n.bright > 40}`);
            note(`black hole only in open sky: ${f.outSky + u.outSky + n.outSky === 0}`);
        }).catch(e => note(`ERROR ${e}`)));
        // The drift (ticket 09): 10 s later on the stars' clock, each star has
        // moved STAR_SPEED picture px a second along its way round the sun
        // (about 17 px here), stays in the sky, and is drawn there.
        let drift0 = [], dt0 = 0, dt1 = 0;
        at(63000, () => { live()?._event && live()._end(); drift0 = live()._layers[0].stars.map(st => boxOf(st.sprite)); dt0 = live()._layers[0].t; });
        at(63200, () => { note(`  layer mode before the drift: ${live()._layers[0].mode}`); live()._layers[0].t += 10000; live()._draw(); });
        let d1 = [];
        at(63900, () => { d1 = live()._layers[0].stars.map(st => boxOf(st.sprite)); dt1 = live()._layers[0].t; shot('drift'); });
        at(64900, () => {   // the screenshot is written a little later
            const im = read('drift');
            import(`file://${live().path}/motion.js`).then(M => {
                const l = live()._layers[0], sky = M.sky(l.monitor, live()._info, live()._stars.ridge);
                const both = drift0.map((p, i) => [p, d1[i]]).filter(([p, q]) => p && q && offSun(p) && offSun(q));
                const moved = both.map(([p, q]) => Math.hypot(q.cx - p.cx, q.cy - p.cy)).sort((u, v) => u - v);
                const inHills = d1.filter(q => q && q.cy > sky.ridgeAt(q.cx)).length;
                let off2 = 0;
                for (const [, q] of both) {
                    const pk = peak(im, q);
                    if (Math.hypot(pk[1] - q.cx, pk[2] - q.cy) > 2)
                        off2++;
                }
                note(`  drift over 10 s: ${both.length} stars, moved ${moved[0]?.toFixed(1)}-${moved[moved.length - 1]?.toFixed(1)} px (median ${moved[moved.length >> 1]?.toFixed(1)}), ${inHills} in the hills, ${off2} not drawn there`);
                // (the stars that passed on to the next part of their way, behind
                // the hills or off the picture, left out)
                const want = M.STAR_SPEED * (dt1 - dt0) / 1000 * M.cover(l.monitor, live()._info.image).scale;
                const wraps = moved.filter(d => d > want + 1).length;
                note(`  expected ${want.toFixed(1)} px, ${wraps} passed on`);
                note(`stars drift at their speed: ${both.length > 50 && Math.abs(moved[moved.length >> 1] - want) < 1 && wraps <= both.length / 20}`);
                note(`drifting stars stay in the sky: ${inHills === 0}`);
                note(`drifted stars are drawn there: ${off2 <= both.length / 20}`);
            }).catch(e => note(`ERROR ${e}`));
        });
        // What the wallpaper costs the Shell (round 3): its processor time
        // over 10 s on an empty desktop, with the wallpaper on and off. Only
        // noted, as a guide; the power is measured on the laptop.
        const cpu = () => {
            const f = new TextDecoder().decode(GLib.file_get_contents('/proc/self/stat')[1]).split(') ')[1].split(' ');
            return (Number(f[11]) + Number(f[12])) * 10;   // ms (100 ticks a second)
        };
        let c0 = 0, onMs = 0;
        let jsMs = 0, frames = 0;
        at(65300, () => {
            live()?._event && live()._end();
            c0 = cpu();
            // the time spent in the extension's own frame code
            const e = live(), orig = e._frame.bind(e);
            e._frame = () => {
                const t0 = GLib.get_monotonic_time();
                orig();
                jsMs += (GLib.get_monotonic_time() - t0) / 1000;
                frames++;
            };
        });
        at(75300, () => { onMs = cpu() - c0; Main.extensionManager.disableExtension(UUID); });
        at(76000, () => { c0 = cpu(); });
        at(86000, () => {
            const offMs = cpu() - c0;
            note(`  processor: ${(onMs / 10).toFixed(0)} ms a second with the wallpaper, ${(offMs / 10).toFixed(0)} without; its frame code ${(jsMs / 10).toFixed(1)} ms a second over ${frames} frames`);
            Main.extensionManager.enableExtension(UUID);
        });
        // A workspace switch (a three-finger swipe sideways) draws its own
        // background over the desktop: it holds a live copy of the layer, so
        // the screen looks the same as the swipe starts and keeps moving
        // (also after the extension was turned off and on, just above).
        const wsAnim = Main.wm._workspaceAnimation, tracker = {orientation: 0, confirmSwipe() {}};
        let swipeAngle = null;
        at(87000, () => shot('desk'));
        at(87500, () => {
            wsAnim._switchWorkspaceBegin(tracker, Main.layoutManager.primaryIndex);
            swipeAngle = angle();
        });
        at(88200, () => {
            const c = copies(Main.uiGroup).filter(a => a.source?.name === 'beslintu-living-wallpaper' && a.mapped);
            note(`swipe has a live copy: ${c.length > 0}`);
            note(`swipe: ${!!live()?._timer && angle() !== swipeAngle ? 'runs' : 'WRONG'}`);
            shot('swipe');
        });
        at(88900, () => {
            const desk = read('desk'), sw = read('swipe');
            const l = live()?._layers[0], cp = l?.copies[0];
            const box = cp ? {x: Math.floor(l.layer.x + cp.x), y: Math.floor(l.layer.y + cp.y), w: Math.ceil(cp.width), h: Math.ceil(cp.height)} : {x: 0, y: 0, w: 0, h: 0};
            // the corona moves meanwhile: compare the whole screen outside it,
            // where only the twinkling stars may differ a little
            const all = diff(desk, sw, {x: 0, y: Main.panel.height + 1, w: desk.w, h: desk.h}, 40);
            const inSun = diff(desk, sw, box, 40);
            note(`  swipe vs desktop: ${all - inSun} px differ outside the sun, ${inSun} in its square`);
            note(`swipe looks like the desktop: ${all - inSun < desk.w * desk.h / 500}`);
            wsAnim._switchWorkspaceEnd(tracker, 100, wsAnim._switchData?.baseMonitorGroup.progress ?? 0);
        });
        at(90000, () => {
            note(`swipe over, copies gone: ${!wsAnim._switchData && !live()?._switching()}`);
            shot('done');
        });
    }

    disable() {}
}
