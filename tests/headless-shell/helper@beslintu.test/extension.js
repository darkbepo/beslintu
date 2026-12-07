// Test helper for tests/headless-shell/run. Takes screenshots and drives a
// virtual mouse; what it does depends on $SCENARIO. Results go to $SHOTDIR.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import St from 'gi://St';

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
        const dev = Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
        const t = () => GLib.get_monotonic_time();
        const click = (ms, x, y, button) => {
            at(ms, () => dev.notify_absolute_motion(t(), x, y));
            at(ms + 200, () => dev.notify_button(t(), button, Clutter.ButtonState.PRESSED));
            at(ms + 300, () => dev.notify_button(t(), button, Clutter.ButtonState.RELEASED));
        };

        if (GLib.getenv('SCENARIO') === 'ssh') {
            // Wait (up to 25 s) for DING's desktop window, then test.
            const isDesk = a => a instanceof Meta.WindowActor &&
                (a.get_meta_window()?.get_window_type() === Meta.WindowType.DESKTOP ||
                 !!a.get_meta_window()?.customJS_ding?._keepAtBottom);
            const started = Date.now();
            GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => {
                const ready = global.window_group.get_children().some(isDesk);
                if (!ready && Date.now() - started < 25000)
                    return true;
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
        at(1500, () => { if (row) click(0, ...row._c, Clutter.BUTTON_PRIMARY); });
        at(2500, () => { if (row) click(0, ...row._c, Clutter.BUTTON_SECONDARY); });
        at(3500, () => St.Clipboard.get_default().get_text(St.ClipboardType.CLIPBOARD,
            (_c, text) => note(`clipboard=${text}`)));
        at(4000, () => shot('after'));
    }

    disable() {}
}
