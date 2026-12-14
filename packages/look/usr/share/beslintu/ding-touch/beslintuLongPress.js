/* Beslintu (spec 023): a finger held still opens the right-click menu.
 *
 * Added to Ubuntu's desktop icons (ding@rastersoft.com) by
 * /usr/lib/beslintu/ding-touch. It watches the button presses DING already
 * gets (a touch arrives as button 1 from the touchscreen), so tapping and
 * dragging work as before; a GTK touch gesture would change those events.
 *
 * After HOLD_MS the hold counts (onHeld: the icon must not open on release);
 * the menu opens when the finger lifts (onMenu). Opened while the finger is
 * still down, GTK 3 would close it, or pick the item under the finger, as the
 * finger lifts.
 */
'use strict';
const GLib = imports.gi.GLib;
const Gdk = imports.gi.Gdk;

var HOLD_MS = 500;   // GNOME's own long-press time
var SLOP = 12;       // px a finger may wander before it is a drag

var LongPress = class {
    constructor(onMenu, onHeld = () => {}) {
        this._onMenu = onMenu;
        this._onHeld = onHeld;
        this._id = 0;
        this._event = null;
        this._held = false;
    }

    // Call on every button-press-event; returns false so DING handles it too.
    press(event) {
        this.cancel();
        const dev = event.get_source_device();
        if (event.get_button()[1] !== 1 || !dev || dev.get_source() !== Gdk.InputSource.TOUCHSCREEN)
            return false;
        [, this._x, this._y] = event.get_root_coords();
        this._event = event.copy();
        this._id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, HOLD_MS, () => {
            this._id = 0;
            this._held = true;
            this._onHeld();
            return GLib.SOURCE_REMOVE;
        });
        return false;
    }

    motion(event) {
        if (!this._id)
            return false;
        const [, x, y] = event.get_root_coords();
        if (Math.abs(x - this._x) > SLOP || Math.abs(y - this._y) > SLOP)
            this.cancel();
        return false;
    }

    // Call on every button-release-event: opens the menu after a hold.
    release(event) {
        const e = this._held ? this._event : null;
        this.cancel();
        if (e) {
            e.button.time = event.get_time();   // the menu's start: now, not the press
            this._onMenu(e);
        }
        return false;
    }

    // A drag, the widget going away: no menu.
    cancel() {
        if (this._id)
            GLib.source_remove(this._id);
        this._id = 0;
        this._event = null;
        this._held = false;
        return false;
    }
};
