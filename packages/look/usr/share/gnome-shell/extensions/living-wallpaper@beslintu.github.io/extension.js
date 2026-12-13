// Beslintu living wallpaper (spec 020): the eclipse wallpaper's corona turns
// slowly and breathes. On each screen, a layer just above GNOME's own
// background (below desktop icons and the cards) holds two copies of the
// corona, cut by scripts/make-living-wallpaper, which turn opposite ways over
// the picture's own corona. The GPU only turns and fades them, so Mutter
// redraws just the square around the sun, 10 times a second.
//
// Decisions live in motion.js; this file reads settings and screens, places
// actors and moves them. Any error removes the layer and leaves the still
// wallpaper.
import Clutter from 'gi://Clutter';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Graphene from 'gi://Graphene';
import Meta from 'gi://Meta';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Motion from './motion.js';

Gio._promisify(Gio.File.prototype, 'read_async');
Gio._promisify(GdkPixbuf.Pixbuf, 'new_from_stream_at_scale_async', 'new_from_stream_finish');

export default class LivingWallpaper extends Extension {
    enable() {
        this._info = null;
        this._layers = [];
        this._timer = 0;
        this._signals = [];
        this._lookalike = new Map();   // file path -> true/false, this session only
        this._cancel = new Gio.Cancellable();
        try {
            const [ok, bytes] = GLib.file_get_contents(`${this.path}/corona.json`);
            this._info = ok ? JSON.parse(new TextDecoder().decode(bytes)) : null;
        } catch (e) {
            console.error(`living-wallpaper: no corona.json: ${e}`);
        }
        if (!this._info)
            return;
        this._bg = new Gio.Settings({schema_id: 'org.gnome.desktop.background'});
        this._iface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        const group = Main.layoutManager._backgroundGroup;
        const on = (obj, sig, fn) => this._signals.push([obj, obj.connect(sig, fn)]);
        for (const key of ['picture-uri', 'picture-uri-dark', 'picture-options'])
            on(this._bg, `changed::${key}`, () => this._sync());
        on(this._iface, 'changed::color-scheme', () => this._sync());
        on(Main.layoutManager, 'monitors-changed', () => this._rebuild());
        // GNOME puts a new background actor on top when it reloads one: keep
        // the layer above every background.
        on(group, 'child-added', (g, child) => {
            if (child instanceof Meta.BackgroundActor)
                this._raise();
        });
        this._sync();
    }

    _mode() {
        const wallpaper = Motion.wallpaperInEffect({
            colorScheme: this._iface.get_string('color-scheme'),
            uri: this._bg.get_string('picture-uri'),
            uriDark: this._bg.get_string('picture-uri-dark'),
        });
        const path = Motion.localPath(wallpaper);
        if (path && !Motion.isEclipse(wallpaper) && !this._lookalike.has(path))
            this._check(path);
        return Motion.mode({
            wallpaper,
            options: this._bg.get_string('picture-options'),
            lookalike: this._lookalike.get(path) === true,
        });
    }

    // Is this other file the same picture? Its size comes from the header;
    // only an eclipse-sized file is decoded, at 1/20 size and off the main
    // thread, once per file this session. The answer arrives later: _sync again.
    _check(path) {
        this._lookalike.set(path, false);
        const fp = this._info.fingerprint;
        let size = null;
        try {
            const [, w, h] = GdkPixbuf.Pixbuf.get_file_info(path);
            size = [w, h];
        } catch (e) {
            return;
        }
        if (!fp || !Motion.sameSize(size, this._info.image))
            return;
        (async () => {
            const stream = await Gio.File.new_for_path(path).read_async(GLib.PRIORITY_LOW, this._cancel);
            const pb = await GdkPixbuf.Pixbuf.new_from_stream_at_scale_async(stream, fp.scale[0], fp.scale[1], false, this._cancel);
            stream.close(null);
            const grey = Motion.greyBox(pb.read_pixel_bytes().toArray(), pb.get_rowstride(), pb.get_n_channels(), fp.box);
            this._lookalike.set(path, Motion.matchesFingerprint(grey, fp));
            this._sync();
        })().catch(e => {
            if (!e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                console.warn(`living-wallpaper: can't read ${path}: ${e}`);
        });
    }

    _sync() {
        if (!this._bg)
            return;   // a late answer after disable()
        this._guard(() => {
            if (this._mode() === 'stopped') {
                this._stop();
                this._clear();
            } else {
                if (!this._layers.length)
                    this._build();
                this._start();
            }
        });
    }

    _rebuild() {
        this._guard(() => {
            this._clear();
            this._sync();
        });
    }

    _build() {
        const group = Main.layoutManager._backgroundGroup;
        const uri = `file://${this.path}/corona.png`;
        for (const m of Main.layoutManager.monitors) {
            const layer = new Clutter.Actor({
                name: 'beslintu-living-wallpaper',
                x: m.x, y: m.y, width: m.width, height: m.height,
                clip_to_allocation: true,
                reactive: false,
            });
            const box = Motion.coronaBox(m, this._info);
            const copies = Motion.corona(0).map(() => {
                const copy = new St.Widget({
                    style: `background-image: url("${uri}"); background-size: cover;`,
                    x: Math.round(box.x), y: Math.round(box.y),
                    width: Math.round(box.size), height: Math.round(box.size),
                    pivot_point: new Graphene.Point({x: 0.5, y: 0.5}),
                    opacity: 0,
                });
                layer.add_child(copy);
                return copy;
            });
            group.add_child(layer);
            this._layers.push({layer, copies});
        }
        this._raise();
        this._t0 = GLib.get_monotonic_time() / 1000;
        this._frame();
    }

    // Just above the topmost background actor, so the status card and the
    // other cards in the same group stay above it.
    _raise() {
        const group = Main.layoutManager._backgroundGroup;
        const bgs = group.get_children().filter(c => c instanceof Meta.BackgroundActor);
        const top = bgs[bgs.length - 1];
        if (!top)
            return;
        for (const {layer} of this._layers)
            group.set_child_above_sibling(layer, top);
    }

    _frame() {
        const now = Motion.corona(GLib.get_monotonic_time() / 1000 - this._t0);
        for (const {copies} of this._layers) {
            copies.forEach((copy, i) => {
                copy.rotation_angle_z = now[i].angle;
                copy.opacity = now[i].opacity;
            });
        }
    }

    _start() {
        if (this._timer)
            return;
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Math.round(1000 / Motion.FPS), () => {
            try {
                this._frame();
                return GLib.SOURCE_CONTINUE;
            } catch (e) {
                this._timer = 0;    // returning REMOVE ends this timer
                this._guard(() => {
                    throw e;
                });
                return GLib.SOURCE_REMOVE;
            }
        });
    }

    _stop() {
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = 0;
    }

    _clear() {
        for (const {layer} of this._layers)
            layer.destroy();
        this._layers = [];
    }

    // On any error: say so once, remove everything, leave the still wallpaper.
    _guard(fn) {
        try {
            fn();
        } catch (e) {
            console.error(`living-wallpaper: ${e}\n${e.stack ?? ''}`);
            this._stop();
            this._clear();
        }
    }

    disable() {
        this._cancel?.cancel();
        this._cancel = null;
        this._lookalike = null;
        this._stop();
        this._clear();
        for (const [obj, id] of this._signals)
            obj.disconnect(id);
        this._signals = [];
        this._bg = this._iface = this._info = null;
    }
}
