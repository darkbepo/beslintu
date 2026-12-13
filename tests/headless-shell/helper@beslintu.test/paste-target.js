// A small GTK window for the clipboard scenario of tests/headless-shell/run.
// Once it has focus it copies a password the way KeePassXC does (the
// x-kde-passwordManagerHint type next to the text) and writes "copied" to
// $SHOTDIR/app.txt; whatever lands in its text box goes to $SHOTDIR/pasted.txt.
//   gjs -m paste-target.js
import GLib from 'gi://GLib';
import Gdk from 'gi://Gdk?version=4.0';
import Gtk from 'gi://Gtk?version=4.0';

const OUT = GLib.getenv('SHOTDIR');
const SECRET = 'hunter2-not-for-history';
const bytes = s => new GLib.Bytes(new TextEncoder().encode(s));

const app = new Gtk.Application({application_id: 'test.beslintu.PasteTarget'});
app.connect('activate', () => {
    const view = new Gtk.TextView();
    const win = new Gtk.ApplicationWindow({application: app, title: 'Paste target',
        default_width: 420, default_height: 160, child: view});
    view.buffer.connect('changed', () =>
        GLib.file_set_contents(`${OUT}/pasted.txt`, view.buffer.text));
    let copied = false;
    win.connect('notify::is-active', () => {
        if (copied || !win.is_active)
            return;
        copied = true;
        // Give the compositor a moment to send keyboard focus, then copy.
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
            win.get_display().get_clipboard().set_content(Gdk.ContentProvider.new_union([
                Gdk.ContentProvider.new_for_bytes('x-kde-passwordManagerHint', bytes('secret')),
                Gdk.ContentProvider.new_for_bytes('text/plain;charset=utf-8', bytes(SECRET)),
            ]));
            GLib.file_set_contents(`${OUT}/app.txt`, 'copied\n');
            return GLib.SOURCE_REMOVE;
        });
    });
    win.present();
    view.grab_focus();
});
app.run([]);
