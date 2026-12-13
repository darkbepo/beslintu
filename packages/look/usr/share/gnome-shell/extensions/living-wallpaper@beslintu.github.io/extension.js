// Beslintu living wallpaper (spec 020): the eclipse wallpaper's corona turns
// slowly and breathes. On each screen, a layer just above GNOME's own
// background (below desktop icons and the cards) holds two copies of the
// corona, cut by scripts/make-living-wallpaper, which turn opposite ways over
// the picture's own corona, and the picture's brightest stars twinkle in
// place (a "bright" and a "dark" picture over each, faded in and out). The
// GPU only turns and fades them, so Mutter
// redraws just the square around the sun, 10 times a second (5 on battery).
//
// It costs nothing while nobody can see it: a screen whose desktop is hidden
// by a maximized or full-screen window stops; the overview, the screen
// shield, a blanked screen and the power saver profile stop every screen.
// With every screen stopped there is no timer at all. Each screen's clock
// only moves while it runs, so it carries on from where it stopped.
//
// Decisions live in motion.js; this file reads settings and screens, places
// actors and moves them. Any error removes the layer and leaves the still
// wallpaper.
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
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
        this._rate = 0;
        this._idle = 0;
        this._power = {onBattery: null, profile: null, blanked: false};
        this._proxies = [];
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
        // The stars are optional: without them the corona still turns.
        this._stars = null;
        this._starContents = null;
        try {
            const [ok, bytes] = GLib.file_get_contents(`${this.path}/stars.json`);
            if (ok) {
                this._stars = JSON.parse(new TextDecoder().decode(bytes));
                this._starSheet = GdkPixbuf.Pixbuf.new_from_file(`${this.path}/stars.png`);
            }
        } catch (e) {
            console.warn(`living-wallpaper: no stars: ${e}`);
            this._stars = null;
        }
        this._bg = new Gio.Settings({schema_id: 'org.gnome.desktop.background'});
        this._iface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        const group = Main.layoutManager._backgroundGroup;
        const on = (obj, sig, fn) => this._signals.push([obj, obj.connect(sig, fn)]);
        for (const key of ['picture-uri', 'picture-uri-dark', 'picture-options'])
            on(this._bg, `changed::${key}`, () => this._sync());
        on(this._iface, 'changed::color-scheme', () => this._sync());
        // Whether anyone can see the desktop. Every change only queues one
        // check for when the Shell is idle.
        const later = () => this._queue();
        for (const sig of ['restacked', 'in-fullscreen-changed', 'window-entered-monitor', 'window-left-monitor'])
            on(global.display, sig, later);
        on(global.workspace_manager, 'active-workspace-changed', later);
        for (const sig of ['size-changed', 'minimize', 'unminimize', 'map', 'destroy'])
            on(global.window_manager, sig, later);
        on(Main.overview, 'showing', later);
        on(Main.overview, 'hidden', later);
        if (Main.screenShield) {
            on(Main.screenShield, 'active-changed', later);
            on(Main.screenShield, 'locked-changed', later);
        }
        on(Main.sessionMode, 'updated', later);
        // Battery, power profile and a blanked screen, over D-Bus, read
        // asynchronously; no answer (no such service) counts as "no".
        this._watch(Gio.DBus.system, 'org.freedesktop.UPower', '/org/freedesktop/UPower',
            'org.freedesktop.UPower', 'OnBattery', v => (this._power.onBattery = v));
        this._watch(Gio.DBus.system, 'org.freedesktop.UPower.PowerProfiles', '/org/freedesktop/UPower/PowerProfiles',
            'org.freedesktop.UPower.PowerProfiles', 'ActiveProfile', v => (this._power.profile = v));
        this._watch(Gio.DBus.session, 'org.gnome.Mutter.DisplayConfig', '/org/gnome/Mutter/DisplayConfig',
            'org.gnome.Mutter.DisplayConfig', 'PowerSaveMode', v => (this._power.blanked = v !== null && v > 0));
        on(Main.layoutManager, 'monitors-changed', () => this._rebuild());
        // GNOME puts a new background actor on top when it reloads one: keep
        // the layer above every background.
        on(group, 'child-added', (g, child) => {
            if (child instanceof Meta.BackgroundActor)
                this._raise();
        });
        this._sync();
    }

    _watch(bus, name, path, iface, prop, set) {
        Gio.DBusProxy.new(bus, Gio.DBusProxyFlags.DO_NOT_CONNECT_SIGNALS | Gio.DBusProxyFlags.DO_NOT_AUTO_START,
            null, name, path, iface, this._cancel, (src, res) => {
                let proxy;
                try {
                    proxy = Gio.DBusProxy.new_finish(res);
                } catch (e) {
                    return;   // cancelled, or no such service: stays "no"
                }
                if (!this._cancel)
                    return;
                const read = () => {
                    set(proxy.get_cached_property(prop)?.unpack() ?? null);
                    this._queue();
                };
                this._proxies.push([proxy, proxy.connect('g-properties-changed', read)]);
                read();
            });
    }

    // One check, when the Shell is next idle, however many signals came.
    _queue() {
        if (this._idle || !this._bg)
            return;
        this._idle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._idle = 0;
            this._sync();
            return GLib.SOURCE_REMOVE;
        });
    }

    _covered() {
        const ws = global.workspace_manager.get_active_workspace();
        const windows = global.get_window_actors().map(a => a.meta_window).filter(w => w).map(w => ({
            monitor: w.get_monitor(),
            normal: w.get_window_type() === Meta.WindowType.NORMAL,
            onActiveWorkspace: w.is_on_all_workspaces() || w.located_on_workspace(ws),
            minimized: w.minimized || !w.showing_on_its_workspace(),
            maximized: w.is_maximized(),
            fullscreen: w.is_fullscreen(),
        }));
        return Motion.coveredScreens(Main.layoutManager.monitors.length, windows);
    }

    _state() {
        const wallpaper = Motion.wallpaperInEffect({
            colorScheme: this._iface.get_string('color-scheme'),
            uri: this._bg.get_string('picture-uri'),
            uriDark: this._bg.get_string('picture-uri-dark'),
        });
        const path = Motion.localPath(wallpaper);
        if (path && !Motion.isEclipse(wallpaper) && !this._lookalike.has(path))
            this._check(path);
        return {
            wallpaper,
            options: this._bg.get_string('picture-options'),
            lookalike: this._lookalike.get(path) === true,
            overview: Main.overview.visible,
            locked: Main.sessionMode.isLocked || !!Main.screenShield?.active || !!Main.screenShield?.locked,
            ...this._power,
        };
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
            const state = this._state();
            if (!Motion.shows(state)) {
                this._stop();
                this._clear();
                return;
            }
            if (!this._layers.length)
                this._build();
            const modes = Motion.screenModes(state, this._covered());
            this._layers.forEach((l, i) => (l.mode = modes[i] ?? 'stopped'));
            this._setRate(Motion.rate(modes));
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
            const stars = this._buildStars(m, layer);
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
            this._layers.push({layer, copies, stars, t: 0, mode: 'stopped'});
        }
        this._raise();
        this._last = GLib.get_monotonic_time() / 1000;
        this._draw();
    }

    // Each star on this screen gets its two pictures, invisible until the
    // twinkle starts; the pictures (small textures) are made once and shared
    // by all screens.
    _buildStars(m, layer) {
        if (!this._stars)
            return [];
        const {cell, cols, stars} = this._stars;
        if (!this._starContents) {
            const ctx = global.stage.context.get_backend().get_cogl_context();
            const make = ([x, y]) => {
                const pb = this._starSheet.new_subpixbuf(x, y, cell, cell);
                const content = St.ImageContent.new_with_preferred_size(cell, cell);
                content.set_bytes(ctx, pb.read_pixel_bytes(),
                    pb.get_has_alpha() ? Cogl.PixelFormat.RGBA_8888 : Cogl.PixelFormat.RGB_888,
                    cell, cell, pb.get_rowstride());
                return content;
            };
            this._starContents = stars.map((_, i) => {
                const c = Motion.starCells(i, cols, cell);
                return {bright: make(c.bright), dark: make(c.dark)};
            });
        }
        const out = [];
        stars.forEach((star, i) => {
            const box = Motion.starBox(m, this._info.image, star, cell);
            if (!box)
                return;
            const actor = content => {
                const a = new Clutter.Actor({content, x: box.x, y: box.y, width: box.size, height: box.size, opacity: 0});
                layer.add_child(a);
                return a;
            };
            out.push({star, bright: actor(this._starContents[i].bright), dark: actor(this._starContents[i].dark)});
        });
        return out;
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

    // Move each running screen's clock on and show it; a stopped screen keeps
    // its picture and its clock, so nothing there is redrawn.
    _frame() {
        const now = GLib.get_monotonic_time() / 1000, dt = now - this._last;
        this._last = now;
        for (const l of this._layers) {
            if (l.mode !== 'stopped')
                l.t = Motion.advance(l.t, dt);
        }
        this._draw(true);
    }

    _draw(runningOnly = false) {
        for (const l of this._layers) {
            if (runningOnly && l.mode === 'stopped')
                continue;
            const now = Motion.corona(l.t);
            l.copies.forEach((copy, i) => {
                copy.rotation_angle_z = now[i].angle;
                copy.opacity = now[i].opacity;
            });
            for (const s of l.stars) {
                const tw = Motion.twinkle(l.t, s.star);
                s.bright.opacity = tw.bright;
                s.dark.opacity = tw.dark;
            }
        }
    }

    _setRate(fps) {
        if (fps === this._rate && (this._timer || !fps))
            return;
        this._stop();
        this._rate = fps;
        if (!fps)
            return;
        this._last = GLib.get_monotonic_time() / 1000;
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Math.round(1000 / fps), () => {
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
        this._rate = 0;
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
        if (this._idle)
            GLib.source_remove(this._idle);
        this._idle = 0;
        for (const [proxy, id] of this._proxies)
            proxy.disconnect(id);
        this._proxies = [];
        this._stop();
        this._clear();
        for (const [obj, id] of this._signals)
            obj.disconnect(id);
        this._signals = [];
        this._bg = this._iface = this._info = null;
        this._stars = this._starContents = this._starSheet = null;
    }
}
