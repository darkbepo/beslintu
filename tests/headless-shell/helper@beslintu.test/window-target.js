// A plain GTK window for the wallpaper scenario of tests/headless-shell/run:
// the helper maximizes it to cover the desktop.
//   gjs -m window-target.js
import Gtk from 'gi://Gtk?version=4.0';

const app = new Gtk.Application({application_id: 'test.beslintu.WindowTarget'});
app.connect('activate', () => new Gtk.ApplicationWindow({application: app, title: 'Wallpaper cover',
    default_width: 400, default_height: 300}).present());
app.run([]);
