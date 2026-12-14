/* Beslintu (spec 023): a finger held still opens the right-click menu.
 *
 * Added to Ubuntu's desktop icons (ding@rastersoft.com) by
 * /usr/lib/beslintu/ding-touch. It watches the button presses DING already
 * gets (a touch arrives as button 1 from the touchscreen), so tapping and
 * dragging work as before; a GTK touch gesture would change those events.
 */
'use strict';
const GLib = imports.gi.GLib;
const Gdk = imports.gi.Gdk;

var HOLD_MS = 500;   // GNOME's own long-press time
var SLOP = 12;       // px a finger may wander before it is a drag

var LongPress = class {
    constructor(onHold) {
        this._onHold = onHold;
        this._id = 0;
        this._event = null;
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
            const e = this._event;
            this._id = 0;
            this._event = null;
            this._onHold(e);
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

    cancel() {
        if (this._id)
            GLib.source_remove(this._id);
        this._id = 0;
        this._event = null;
        return false;
    }
};
