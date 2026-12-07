// Test helper for tests/headless-shell/run: screenshot at 12 s, a drag on the
// floating keyboard's move bar, screenshot at 14 s (into $SHOTDIR).
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import Clutter from 'gi://Clutter';
export default class X {
  enable() {
    const at = (ms, f) => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => { try { f(); } catch (e) { log('HELPER ' + e); } return false; });
    const shot = name => { const s = new Shell.Screenshot();
      const f = Gio.File.new_for_path(GLib.getenv('SHOTDIR') + '/' + name + '.png');
      const st = f.replace(null, false, Gio.FileCreateFlags.NONE, null);
      s.screenshot(false, st, (o, r) => { try { o.screenshot_finish(r); } catch (e) { log('shot ' + e); } st.close(null); }); };
    const seat = Clutter.get_default_backend().get_default_seat();
    const dev = seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
    const t = () => GLib.get_monotonic_time();
    at(12000, () => shot('before'));
    at(12500, () => dev.notify_absolute_motion(t(), 640, 580));
    at(12800, () => dev.notify_button(t(), Clutter.BUTTON_PRIMARY, Clutter.ButtonState.PRESSED));
    for (let i = 1; i <= 10; i++) at(12900 + i * 50, () => dev.notify_absolute_motion(t(), 640 - i * 20, 580 - i * 35));
    at(13600, () => dev.notify_button(t(), Clutter.BUTTON_PRIMARY, Clutter.ButtonState.RELEASED));
    at(14200, () => shot('after'));
  }
  disable() {}
}
