// Test helper for tests/headless-shell/run. Takes screenshots and drives a
// virtual mouse; what it does depends on $SCENARIO. Results go to $SHOTDIR.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import St from 'gi://St';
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
        const dev = Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
        const t = () => GLib.get_monotonic_time();
        const click = (ms, x, y, button) => {
            at(ms, () => dev.notify_absolute_motion(t(), x, y));
            at(ms + 200, () => dev.notify_button(t(), button, Clutter.ButtonState.PRESSED));
            at(ms + 300, () => dev.notify_button(t(), button, Clutter.ButtonState.RELEASED));
        };

        if (GLib.getenv('SCENARIO') === 'ssh' || GLib.getenv('SCENARIO') === 'rename') {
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

    disable() {}
}
