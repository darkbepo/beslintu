// Beslintu login eclipse (spec 006). Runs only in the login screen (GDM),
// switched on by beslintu-look's GDM settings drop-in.
//
// It adds one layer at the bottom of the login dialog's group: the lock
// image's sky and hills without the sun (sky.jpg, drawn like the greeter's
// own "cover" background) and the eclipse (eclipse.png) kept exactly behind
// the password prompt's avatar, its black disc 1 px inside the picture so no
// black shows. On the user list there is no eclipse; it fades in with the
// prompt. GDM's own background stays the lock image with the sun in it, so
// if this extension doesn't load, the login screen still looks right.
//
// It reads GNOME Shell 50's login dialog internals (screenShield._dialog,
// its _authPrompt). If they aren't there it adds nothing.
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const INSET = 1;          // disc radius = avatar radius - INSET
const FADE_IN = 300, FADE_OUT = 200;

// The prompt avatar's centre and radius in stage coordinates, or null.
export function promptAvatar(dialog) {
    const prompt = dialog?._authPrompt;
    if (!prompt?.visible)
        return null;
    let found = null;
    const walk = a => {
        if (found)
            return;
        if (a.has_style_class_name?.('user-icon') && a.is_mapped()) {
            found = a;
            return;
        }
        for (const c of a.get_children())
            walk(c);
    };
    walk(prompt);
    if (!found)
        return null;
    const [x, y] = found.get_transformed_position();
    const [w, h] = found.get_transformed_size();
    if (!w || !h)
        return null;
    return {x: x + w / 2, y: y + h / 2, r: Math.min(w, h) / 2};
}

// Where the sprite goes, relative to `origin`, so its disc sits on `avatar`.
export function spriteBox(avatar, sprite, origin = [0, 0]) {
    const s = (avatar.r - INSET) / sprite.r;
    return {
        x: Math.round(avatar.x - origin[0] - sprite.cx * s),
        y: Math.round(avatar.y - origin[1] - sprite.cy * s),
        size: Math.round(sprite.size * s),
    };
}

export default class LoginEclipse extends Extension {
    enable() {
        const group = Main.screenShield?._lockDialogGroup;
        if (!group || !('_dialog' in Main.screenShield)) {
            console.warn('login-eclipse: no login dialog group; doing nothing');
            return;
        }
        const [ok, bytes] = GLib.file_get_contents(`${this.path}/eclipse.json`);
        this._sprite = ok ? JSON.parse(new TextDecoder().decode(bytes)) : null;
        if (!this._sprite)
            return;

        this._layer = new St.Widget({
            style_class: 'beslintu-login-eclipse',
            style: `background-image: url("file://${this.path}/sky.jpg"); background-size: cover; background-color: black;`,
            layout_manager: new Clutter.FixedLayout(),
            x_expand: true,
            y_expand: true,
        });
        this._layer.add_constraint(new Clutter.BindConstraint({source: group, coordinate: Clutter.BindCoordinate.SIZE}));
        this._sun = new St.Widget({
            style_class: 'beslintu-login-eclipse-sun',
            style: `background-image: url("file://${this.path}/eclipse.png"); background-size: cover;`,
            visible: false,
            opacity: 0,
        });
        this._layer.add_child(this._sun);
        this._layer.connect('destroy', () => {
            this._layer = this._sun = null;
        });
        group.insert_child_at_index(this._layer, 0);

        this._box = null;
        this._later = global.compositor.get_laters().add(Meta.LaterType.BEFORE_REDRAW, () => {
            this._sync();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _sync() {
        if (!this._sun)
            return;
        const avatar = promptAvatar(Main.screenShield?._dialog);
        if (!avatar) {
            if (this._box) {
                this._box = null;
                this._sun.ease({
                    opacity: 0, duration: FADE_OUT, mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                    onComplete: () => this._sun?.hide(),
                });
            }
            return;
        }
        const box = spriteBox(avatar, this._sprite, this._layer.get_transformed_position());
        const key = `${box.x},${box.y},${box.size}`;
        if (key === this._box)
            return;
        const appearing = !this._box;
        this._box = key;
        this._sun.set_position(box.x, box.y);
        this._sun.set_size(box.size, box.size);
        if (appearing) {
            this._sun.remove_all_transitions();
            this._sun.show();
            this._sun.ease({opacity: 255, duration: FADE_IN, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
        }
    }

    disable() {
        if (this._later)
            global.compositor.get_laters().remove(this._later);
        this._later = 0;
        this._layer?.destroy();
        this._layer = this._sun = null;
    }
}
