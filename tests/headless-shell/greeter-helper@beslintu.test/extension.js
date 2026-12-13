// Test helper for tests/headless-shell/greeter. Saves list.png (the user
// list), prompt.png (the password prompt for the first user) and keyboard.png
// (the floating keyboard after a touch tap on the password field), and writes
// each visible avatar's centre and size to helper.txt in $SHOTDIR. There is
// no GDM behind the test greeter, so its own start-up stops before the user
// list; the helper calls the login dialog's steps itself (its private
// methods, as of GNOME Shell 50). It also reports where the login eclipse
// (spec 006) is: hidden or not on the list, and on the prompt how far its
// disc centre is from the avatar's and its radius against the avatar's.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const OUT = GLib.getenv('SHOTDIR');
const log_ = [];
const note = s => { log_.push(s); GLib.file_set_contents(`${OUT}/helper.txt`, log_.join('\n') + '\n'); };

export default class X {
    enable() {
        const at = (ms, f) => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
            try { f(); } catch (e) { note(`ERROR ${e}`); }
            return false;
        });
        const shot = name => {
            const s = new Shell.Screenshot();
            const st = Gio.File.new_for_path(`${OUT}/${name}.png`).replace(null, false, Gio.FileCreateFlags.NONE, null);
            s.screenshot(false, st, (o, r) => { try { o.screenshot_finish(r); } catch (e) { note(`shot ${e}`); } st.close(null); });
        };
        const walk = (a, f) => { f(a); for (const c of a.get_children()) walk(c, f); };
        const avatars = stage => {
            const found = [];
            walk(global.stage, a => {
                if (a.has_style_class_name?.('user-icon') && a.is_mapped()) {
                    const [x, y] = a.get_transformed_position();
                    const [w, h] = a.get_transformed_size();
                    found.push(a);
                    this._lastAvatar = [x + w / 2, y + h / 2, Math.min(w, h) / 2];
                    note(`${stage} avatar centre=${Math.round(x + w / 2)},${Math.round(y + h / 2)} size=${Math.round(w)}x${Math.round(h)}`);
                }
            });
            if (!found.length)
                note(`${stage} avatar NONE`);
            return found;
        };
        const eclipse = stage => {
            let sun = null;
            walk(global.stage, a => { if (!sun && a.has_style_class_name?.('beslintu-login-eclipse-sun')) sun = a; });
            if (!sun) {
                note(`${stage} eclipse NONE`);
                return;
            }
            if (!sun.visible || sun.opacity === 0 || !sun.is_mapped()) {
                note(`${stage} eclipse hidden`);
                return;
            }
            const ext = Main.extensionManager.lookup('login-eclipse@beslintu.github.io');
            const [, bytes] = GLib.file_get_contents(`${ext.path}/eclipse.json`);
            const sprite = JSON.parse(new TextDecoder().decode(bytes));
            const [x, y] = sun.get_transformed_position();
            const [w] = sun.get_transformed_size();
            const k = w / sprite.size;
            const disc = [x + sprite.cx * k, y + sprite.cy * k, sprite.r * k];
            const av = this._lastAvatar;
            if (!av) {
                note(`${stage} eclipse shown but no avatar`);
                return;
            }
            note(`${stage} eclipse offset=${(disc[0] - av[0]).toFixed(1)},${(disc[1] - av[1]).toFixed(1)} ` +
                 `radius=${disc[2].toFixed(1)} avatar-radius=${av[2].toFixed(1)} opacity=${sun.opacity}`);
        };
        const [sw, sh] = global.stage.get_size();
        note(`screen=${sw}x${sh}`);
        const dialog = () => Main.screenShield._dialog;
        at(5000, () => dialog()._showUserList());
        at(8000, () => { avatars('list'); eclipse('list'); shot('list'); });
        at(9000, () => {
            const d = dialog();
            const item = d._userList._box.get_children()[0];
            if (!item) {
                note('no user in the list');
                return;
            }
            d._userSelectionBox.hide();
            d._authPrompt.setUser(item.user);
            d._authPrompt.setQuestion('Password');
            d._authPrompt.show();
        });
        at(11000, () => { avatars('prompt'); eclipse('prompt'); shot('prompt'); });
        // The floating keyboard (spec 019): a touch tap on the password field opens it.
        const osk = () => Main.extensionManager.lookup('gjsosk@vishram1123.com');
        const touch = Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.TOUCHSCREEN_DEVICE);
        at(12000, () => {
            const e = dialog()._authPrompt._entry;
            const [x, y] = e.get_transformed_position(), [w, h] = e.get_transformed_size();
            touch.notify_touch_down(GLib.get_monotonic_time(), 0, x + w / 2, y + h / 2);
            touch.notify_touch_up(GLib.get_monotonic_time() + 80000, 0);
        });
        at(14000, () => {
            note(`login keyboard: active=${osk()?.state === 1} opened=${!!osk()?.stateObj?.Keyboard?.opened}`);
            shot('keyboard');
        });
    }
}
