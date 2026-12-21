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
// The overview and a workspace switch (also by a three-finger swipe) draw
// their own copies of GNOME's still background over the desktop; each of
// those gets a live copy of its screen's layer (a Clutter.Clone), and while
// one shows every screen runs, so the wallpaper keeps moving there too.
//
// Now and then a rare event plays in the sky of one screen, one at a time
// (a shooting star, a far-away ship, a nova, a black hole). While something moves it draws 30 frames a
// second, then back to 10. For tests and the curious, Looking Glass can start
// one now:
//   Main.extensionManager.lookup('living-wallpaper@beslintu.github.io')
//       .stateObj.startEvent('meteor')   // or 'ship', 'nova', 'hole'
//
// Spec 030: a Wallpaper tile in the top-right menu cycles Off, Normal and
// Fast (faster movement, events twice as often). Until the user picks a step,
// a cost check decides: once per login (and after a change of screens), while
// nobody uses the PC, it compares the Shell's CPU time over 15 s running with
// 15 s paused, and turns the wallpaper off where it costs more than 15 % of a
// core.
//
// Decisions live in motion.js; this file reads settings and screens, places
// actors and moves them. Any error removes the layer and leaves the still
// wallpaper.
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Graphene from 'gi://Graphene';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as Workspace from 'resource:///org/gnome/shell/ui/workspace.js';
import * as WorkspaceAnimation from 'resource:///org/gnome/shell/ui/workspaceAnimation.js';
import {QuickToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Motion from './motion.js';

const SCHEMA = 'org.gnome.shell.extensions.beslintu-wallpaper';
const CHECK_AFTER = 60;     // s of running at full rate before the cost check
const CHECK_RETRY = 30;     // s before trying again (someone used the PC)
const CHECK_TRIES = 5;      // dropped checks per login (or change of screens)
const CHECK_IDLE = 5000;    // ms without input before the check starts

// The Shell's own CPU time so far, in ticks (utime + stime).
function shellTicks() {
    const [, bytes] = GLib.file_get_contents('/proc/self/stat');
    const text = new TextDecoder().decode(bytes);
    const f = text.slice(text.lastIndexOf(')') + 2).split(' ');
    return Number(f[11]) + Number(f[12]);
}

function idleMs() {
    return global.backend.get_core_idle_monitor().get_idletime();
}

const WallpaperToggle = GObject.registerClass(
class WallpaperToggle extends QuickToggle {
    _init(onClick) {
        super._init({title: 'Wallpaper', iconName: 'preferences-desktop-wallpaper-symbolic', toggleMode: false});
        this.add_style_class_name('beslintu-wallpaper');
        this.connect('clicked', onClick);
    }

    show(t, visible) {
        this.checked = t.checked;
        this.subtitle = t.subtitle;
        this.visible = visible;
    }
});

Gio._promisify(Gio.File.prototype, 'read_async');
Gio._promisify(GdkPixbuf.Pixbuf, 'new_from_stream_at_scale_async', 'new_from_stream_finish');

// The black hole's bending of space: over a copy of GNOME's own background
// in a small square, the stars round the middle are pushed outward (the
// picture magnified up to 1.7 x), fading to the untouched picture at the
// square's edge (the prototype's mask: full at R, 0.8 halfway, 0 at L).
const LENS_DECLARATIONS = `
uniform float mag;
uniform float bend;
uniform float inner;
`;
const LENS_CODE = `
vec2 c = vec2(0.5, 0.5);
vec2 d = cogl_tex_coord_in[0].xy - c;
float r = length(d) * 2.0;
vec4 orig = texture2D(cogl_sampler0, cogl_tex_coord_in[0].xy);
vec4 bent = texture2D(cogl_sampler0, c + d / mag);
float k = clamp((r - inner) / (1.0 - inner), 0.0, 1.0);
float w = r >= 1.0 ? 0.0 : (k < 0.5 ? mix(1.0, 0.8, k * 2.0) : mix(0.8, 0.0, (k - 0.5) * 2.0));
cogl_color_out = mix(orig, bent, w * bend);
`;
const LensEffect = GObject.registerClass(class LensEffect extends Shell.GLSLEffect {
    vfunc_build_pipeline() {
        this.add_glsl_snippet(Cogl.SnippetHook.FRAGMENT, LENS_DECLARATIONS, LENS_CODE, true);
    }

    setValues(mag, bend, inner) {
        this._loc ??= ['mag', 'bend', 'inner'].map(n => this.get_uniform_location(n));
        [mag, bend, inner].forEach((v, i) => this.set_uniform_float(this._loc[i], 1, [v]));
        this.queue_repaint();
    }
});

// The ring round the sun ripples: in the square round the disc, just outside
// the disc's edge (at 1 / RIM_Q of the square's half, `ring`), GNOME's
// background is read a little further in or out, by a slow wave of three
// and five lobes, and a soft light runs round it. Inside the edge nothing
// moves, so the disc stays a perfect circle; the ripple is 0 at the edge and
// 0 again 0.15 further out.
const RIM_DECLARATIONS = `
uniform float phase;
uniform float amp;
uniform float ring;
uniform float side;
`;
const RIM_CODE = `
vec2 c = vec2(0.5, 0.5);
vec2 d = cogl_tex_coord_in[0].xy - c;
float r = length(d) * 2.0;
float a = atan(d.y, d.x);
float t = clamp((r - ring) / 0.15, 0.0, 1.0);
float w = sin(3.14159 * t);
float wave = 0.6 * sin(3.0 * a + phase) + 0.4 * sin(5.0 * a - 1.3 * phase + 1.0);
float rs = r - amp * w * wave;
float glow = 1.0 + 0.6 * (amp / 0.0193) * w * pow(0.5 + 0.5 * sin(a - 0.5 * phase), 3.0);
vec2 p = r > 0.0001 ? c + d / r * rs : c;
// blended between the four nearest pixels, so the bent edge stays smooth
vec2 q = p * side - 0.5;
vec2 f = fract(q);
vec2 b = (floor(q) + 0.5) / side;
float e = 1.0 / side;
vec4 col = mix(mix(texture2D(cogl_sampler0, b), texture2D(cogl_sampler0, b + vec2(e, 0.0)), f.x),
               mix(texture2D(cogl_sampler0, b + vec2(0.0, e)), texture2D(cogl_sampler0, b + vec2(e, e)), f.x), f.y);
cogl_color_out = vec4(min(col.rgb * glow, vec3(col.a)), col.a);
`;
const RimEffect = GObject.registerClass(class RimEffect extends Shell.GLSLEffect {
    vfunc_build_pipeline() {
        this.add_glsl_snippet(Cogl.SnippetHook.FRAGMENT, RIM_DECLARATIONS, RIM_CODE, true);
    }

    setValues(phase, amp, ring, side) {
        this._loc ??= ['phase', 'amp', 'ring', 'side'].map(n => this.get_uniform_location(n));
        [phase, amp, ring, side].forEach((v, i) => this.set_uniform_float(this._loc[i], 1, [v]));
        this.queue_repaint();
    }
});

// Lays out a copy of a screen's layer in the overview's workspace
// background, whose box has another shape than the screen: scaled evenly and
// centred, as GNOME zooms the picture there (motion.js coverCopy). Asks for no
// size, so the overview's layout is not changed.
const CoverLayout = GObject.registerClass(class CoverLayout extends Clutter.LayoutManager {
    _init(monitor, image) {
        super._init();
        this._monitor = monitor;
        this._image = image;
    }

    vfunc_get_preferred_width() {
        return [0, 0];
    }

    vfunc_get_preferred_height() {
        return [0, 0];
    }

    vfunc_allocate(container, box) {
        const c = Motion.coverCopy(this._monitor, this._image, box.get_width(), box.get_height());
        const child = Clutter.ActorBox.new(c.x, c.y, c.x + c.width, c.y + c.height);
        for (const a of container.get_children())
            a.allocate(child);
    }
});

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
        this._sched = Motion.scheduler(Math.random);
        this._event = null;
        this._lookalike = new Map();   // file path -> true/false, this session only
        this._cancel = new Gio.Cancellable();
        this._mirrors = new Set();     // live copies of the layers: {clone, parent, index, kind}
        this._patches = [];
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
        // the Wallpaper tile and the cost check (spec 030)
        this._heavy = null;   // the check's answer this login: true, false or not yet
        this._tries = 0;
        this._cost = null;
        this._checkTimer = 0;
        this._settings = this.getSettings(SCHEMA);
        on(this._settings, 'changed::mode', () => this._sync());
        this._toggle = new WallpaperToggle(() => {
            this._settings.set_string('mode', Motion.nextMode(this._mode()));
        });
        // the Shell may destroy the tile itself (at logout) before disable()
        this._toggle.connect('destroy', () => (this._toggle = null));
        this._indicator = new SystemIndicator();
        this._indicator.quickSettingsItems.push(this._toggle);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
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
        on(Main.overview, 'showing', () => {
            this._mirrorOverview();
            later();
        });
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
        this._patchBackgrounds();
        this._sync();
    }

    // The overview's and the workspace switch's own backgrounds: a copy of
    // the layer above each new one. GNOME's code runs first and unchanged.
    _patchBackgrounds() {
        const self = this;
        const patch = (proto, name, after) => {
            const orig = proto[name];
            proto[name] = function (...args) {
                const out = orig.apply(this, args);
                try {
                    after(this, args);
                } catch (e) {
                    console.warn(`living-wallpaper: no copy over this background: ${e}`);
                }
                return out;
            };
            this._patches.push([proto, name, orig]);
        };
        // the switch: built when it starts, above global.window_group
        patch(WorkspaceAnimation.WorkspaceBackground.prototype, '_createBackground',
            bg => self._mirror(bg, bg._monitor.index, 'switch'));
        // the overview: a workspace added while it is open (the others are
        // found when it shows, as they may be older than this extension)
        patch(Workspace.WorkspaceBackground.prototype, '_init',
            (bg, [index]) => self._mirror(bg._backgroundGroup, index, 'overview'));
        this._mirrorOverview();
    }

    _mirrorOverview() {
        const walk = actor => {
            if (actor instanceof Workspace.WorkspaceBackground && actor._backgroundGroup)
                this._mirror(actor._backgroundGroup, actor._monitorIndex, 'overview');
            else
                actor.get_children().forEach(walk);
        };
        this._guard(() => walk(Main.layoutManager.overviewGroup));
    }

    _mirror(parent, index, kind) {
        if (!this._mirrors || parent._beslintuMirror)
            return;
        // the switch's background is the screen's size; the overview's has
        // its own shape, so there the copy sits in a box that fits it in
        const monitor = Main.layoutManager.monitors[index];
        if (!monitor)
            return;
        const clone = new Clutter.Clone({
            name: 'beslintu-living-wallpaper-copy',
            source: this._layers[index]?.layer ?? null,
            reactive: false,
        });
        if (kind === 'overview') {
            const box = new Clutter.Actor({
                layout_manager: new CoverLayout(monitor, this._info.image),
                x_expand: true,
                y_expand: true,
                reactive: false,
            });
            box.add_child(clone);
            parent.add_child(box);
            clone.connect('destroy', () => box.destroy());
        } else {
            parent.add_child(clone);
        }
        parent._beslintuMirror = clone;
        const rec = {clone, parent, index, kind};
        this._mirrors.add(rec);
        clone.connect('destroy', () => {
            this._mirrors?.delete(rec);
            delete parent._beslintuMirror;
            if (kind === 'switch')
                this._queue();
        });
        if (kind === 'switch')
            this._queue();
    }

    // While a switch's copies exist (or the overview is open), every
    // workspace's wallpaper can be seen.
    _switching() {
        return [...this._mirrors ?? []].some(r => r.kind === 'switch');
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
            wallpaperMode: this._mode(),
            measuring: !!this._cost?.paused,
            options: this._bg.get_string('picture-options'),
            lookalike: this._lookalike.get(path) === true,
            overview: Main.overview.visible || this._switching(),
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
            const m = state.wallpaperMode;
            this._toggle?.show(Motion.tile(m, m === 'off' && this._chosen() === null),
                Motion.shows({...state, wallpaperMode: 'normal'}));
            if (!Motion.shows(state)) {
                this._stop();
                this._clear();
                this._checkDue(false);
                return;
            }
            if (!this._layers.length)
                this._build();
            const modes = Motion.screenModes(state, this._covered());
            this._layers.forEach((l, i) => (l.mode = modes[i] ?? 'stopped'));
            this._setRate(Motion.rateWith(modes, this._event?.kind));
            // events come about every 25 s, so they don't hold the check back
            this._checkDue(Motion.rate(modes) === Motion.FPS);
        });
    }

    // ---- the Wallpaper tile and the cost check (spec 030) --------------------
    // The user's step, or null when they never picked one.
    _chosen() {
        return this._settings.get_user_value('mode') === null ? null : this._settings.get_string('mode');
    }

    _mode() {
        return Motion.effectiveMode(this._chosen(), this._heavy);
    }

    // After every check of the state: start the cost check after a minute of
    // running at full rate, if nothing decided yet; drop a running check when
    // the wallpaper no longer runs at full rate (a window, an event, a step
    // picked). `full`: running at the full rate (an event may play).
    _checkDue(full) {
        if (this._chosen() !== null || this._heavy !== null || this._tries >= CHECK_TRIES) {
            if (this._cost || this._checkTimer)
                this._dropCheck(false);
            return;
        }
        if (this._cost) {
            if (!this._cost.paused && !full)
                this._dropCheck(true);
            return;
        }
        if (!full) {
            this._clearCheckTimer();
        } else if (!this._checkTimer) {
            this._checkTimer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, CHECK_AFTER, () => {
                this._checkTimer = 0;
                this._guard(() => this._startCheck());
                return GLib.SOURCE_REMOVE;
            });
        }
    }

    _clearCheckTimer() {
        if (this._checkTimer)
            GLib.source_remove(this._checkTimer);
        this._checkTimer = 0;
        this._quiet = false;
    }

    _later(seconds, fn) {
        this._clearCheckTimer();
        this._checkTimer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, seconds, () => {
            this._checkTimer = 0;
            this._guard(fn);
            return GLib.SOURCE_REMOVE;
        });
    }

    _startCheck() {
        if (this._event) {
            this._later(10, () => this._startCheck());
            this._quiet = true;   // no new event while it waits for this one to end
            return;
        }
        this._quiet = false;
        if (this._rate !== Motion.FPS)
            return;   // _sync starts the minute again when it runs
        if (idleMs() < CHECK_IDLE) {
            this._later(CHECK_RETRY, () => this._startCheck());
            return;
        }
        this._cost = {ticks: shellTicks(), idle: idleMs(), paused: false};
        this._later(Motion.CHECK_SECONDS, () => this._pauseCheck());
    }

    _pauseCheck() {
        const c = this._cost;
        if (!c || this._rate !== Motion.FPS || this._event || idleMs() < c.idle + Motion.CHECK_SECONDS * 1000 - 1000) {
            this._dropCheck(true);
            return;
        }
        const now = shellTicks();
        c.running = now - c.ticks;
        c.ticks = now;
        c.paused = true;
        this._sync();
        this._later(Motion.CHECK_SECONDS, () => this._endCheck());
    }

    _endCheck() {
        const c = this._cost;
        if (!c)
            return;
        const pausedTicks = shellTicks() - c.ticks;
        // still nobody at the PC, and it would still run at full rate
        const state = {...this._state(), measuring: false};
        const modes = Motion.screenModes(state, this._covered());
        const ok = idleMs() >= c.idle + 2 * Motion.CHECK_SECONDS * 1000 - 1000 &&
            Motion.rate(modes) === Motion.FPS;
        this._cost = null;
        this._quiet = false;
        if (!ok) {
            this._tries++;
            this._sync();
            return;
        }
        const cost = Motion.cost(c.running, pausedTicks, Motion.CHECK_SECONDS);
        this._heavy = Motion.tooHeavy(cost);
        console.log(`living-wallpaper: costs ${Math.round(cost * 100)} % of a core here` +
            (this._heavy ? ', turned off' : ', keeps running'));
        this._sync();
    }

    // `retry`: count it as a dropped try (someone used the PC, a window
    // covered it); otherwise the check is no longer wanted.
    _dropCheck(retry) {
        this._clearCheckTimer();
        const wasPaused = this._cost?.paused;
        this._cost = null;
        this._quiet = false;
        if (retry)
            this._tries++;
        if (wasPaused)
            this._sync();
    }

    _rebuild() {
        this._guard(() => {
            // the cost depends on the screens: check again
            this._dropCheck(false);
            this._heavy = null;
            this._tries = 0;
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
            const rim = this._buildRim(m, layer, box, stars);
            group.add_child(layer);
            this._layers.push({layer, copies, stars, rim, monitor: m, t: 0, mode: 'stopped'});
        }
        this._raise();
        for (const r of this._mirrors)
            r.clone.source = this._layers[r.index]?.layer ?? null;
        this._last = GLib.get_monotonic_time() / 1000;
        this._draw();
    }

    // Each star on this screen gets its pictures, invisible until they fade
    // in: the sky behind it, which covers it where the picture has it, and
    // the star alone twice (the second for the twinkle's extra light), which
    // drift (ticket 09). The pictures (small textures) and each star's
    // circle are made once and shared by all screens.
    _buildStars(m, layer) {
        if (!this._stars)
            return [];
        const {cell, cols, stars, ridge} = this._stars;
        this._arcs ??= stars.map(st => Motion.starArc(st, this._info.disc, ridge, this._info.image, cell));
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
        const size = Motion.cover(m, this._info.image).scale * cell;
        const actor = (content, at) => {
            const a = new Clutter.Actor({content, x: at?.x ?? 0, y: at?.y ?? 0, width: size, height: size, opacity: 0, visible: !!at,
                pivot_point: new Graphene.Point({x: 0.5, y: 0.5})});
            layer.add_child(a);
            return a;
        };
        stars.forEach((star, i) => {
            const box = Motion.starBox(m, this._info.image, star, cell);
            // the sky cells first, so no star ever passes under one
            out.push({star, index: i, arc: this._arcs[i], dark: box ? actor(this._starContents[i].dark, box) : null});
        });
        for (const s of out) {
            s.sprite = actor(this._starContents[s.index].bright, null);
            s.glow = actor(this._starContents[s.index].bright, null);
        }
        return out;
    }

    // The bending ring: a copy of this screen's background in the square
    // round the disc, at the bottom of the layer, drawn through RimEffect.
    // The stars' sky pictures in that square move into it, so they bend with
    // the ring; those on the ring itself (a smoothed sky, which would show
    // a blurred piece of its edge) are left out: in the glare no star shows
    // there anyway. Without it (no
    // background actor, no shader) the ring just stays still.
    _buildRim(m, layer, box, stars) {
        try {
            const source = Main.layoutManager._backgroundGroup.get_children()
                .filter(c => c instanceof Meta.BackgroundActor && c.monitor === m.index).pop();
            if (!source)
                return null;
            const cx = box.x + box.size / 2, cy = box.y + box.size / 2;
            const half = Motion.RIM_Q * this._info.disc[2] * Motion.cover(m, this._info.image).scale;
            const actor = new Clutter.Actor({x: cx - half, y: cy - half, width: 2 * half, height: 2 * half, clip_to_allocation: true});
            actor.add_child(new Clutter.Clone({source, x: -(cx - half), y: -(cy - half), width: m.width, height: m.height}));
            const R = half / Motion.RIM_Q;
            for (const s of stars) {
                const dark = s.dark;
                if (dark && Math.abs(Math.hypot(dark.x + dark.width / 2 - cx, dark.y + dark.height / 2 - cy) - R) < 0.16 * R + dark.width) {
                    dark.destroy();
                    s.dark = null;
                    continue;
                }
                if (dark && dark.x + dark.width > cx - half && dark.y + dark.height > cy - half && dark.x < cx + half && dark.y < cy + half) {
                    layer.remove_child(dark);
                    actor.add_child(dark);
                    dark.set_position(dark.x - (cx - half), dark.y - (cy - half));
                }
            }
            const effect = new RimEffect();
            actor.add_effect(effect);
            layer.insert_child_at_index(actor, 0);
            return {actor, effect};
        } catch (e) {
            console.warn(`living-wallpaper: the ring stays still: ${e}`);
            return null;
        }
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
        const pace = Motion.pace(this._mode());
        for (const l of this._layers) {
            if (l.mode !== 'stopped')
                l.t = Motion.advance(l.t, dt, pace.clock);
        }
        this._draw(true);
        this._events(dt);
    }

    // ---- rare events ---------------------------------------------------------
    // The events that exist so far; tickets 05 and 06 add the others.
    static EVENTS = {
        meteor: '_startMeteor',
        ship: '_startShip',
        nova: '_startNova',
        hole: '_startHole',
    };

    _events(dt) {
        const modes = this._layers.map(l => l.mode);
        // no new event while the cost check measures (it would cost more)
        if (!this._cost && !this._quiet) {
            const out = Motion.schedulerTick(this._sched, dt, modes, Math.random,
                Object.keys(LivingWallpaper.EVENTS), Motion.pace(this._mode()).events);
            this._sched = out.s;
            if (out.event && !this._begin(out.event.kind, out.event.screen))
                this._sched = Motion.eventDone(this._sched);
        }
        const ev = this._event;
        if (!ev)
            return;
        // an event pauses with its screen, like everything else there
        if (this._layers[ev.screen]?.mode === 'stopped')
            return;
        ev.t = Motion.advance(ev.t, dt);
        if (ev.step(ev.t) === false)
            this._end();
    }

    // Start an event on a screen now; false when it has no place there.
    _begin(kind, screen, opts = {}) {
        const l = this._layers[screen], start = LivingWallpaper.EVENTS[kind];
        if (!l || !start)
            return false;
        const m = Main.layoutManager.monitors[screen];
        const sky = Motion.sky(m, this._info, this._stars?.ridge ?? {step: 1, y: [m.height * 10]});
        const ev = this[start](l.layer, sky, m, opts, screen);
        if (!ev)
            return false;
        // opts.at: start partway through (tests: a 50 s black hole at 25 s)
        this._event = {kind, screen, t: opts.at ?? 0, ...ev};
        ev.step(this._event.t);
        this._sync();
        return true;
    }

    _end() {
        this._event?.actor?.destroy();
        this._event?.extra?.destroy();
        this._event = null;
        this._sched = Motion.eventDone(this._sched);
        this._sync();
    }

    // The debug hook: start an event now, on the first screen that runs (or
    // the first screen). Ends one already playing. Not in any menu.
    // startEvent('hole', {lens: false}) shows the black hole without bending;
    // {at: ms} starts partway through.
    startEvent(kind, opts = {}) {
        if (!this._layers.length || !LivingWallpaper.EVENTS[kind])
            return false;
        if (this._event)
            this._end();
        const i = Math.max(0, this._layers.findIndex(l => l.mode !== 'stopped'));
        this._sched = {...this._sched, busy: true};
        if (this._begin(kind, i, opts))
            return true;
        this._sched = Motion.eventDone(this._sched);
        return false;
    }

    // A part of one of the event pictures (a cell of a sheet), as an actor.
    _piece(file, [x, y, w, h], props) {
        this._sheets ??= new Map();
        let pb = this._sheets.get(file);
        if (!pb) {
            pb = GdkPixbuf.Pixbuf.new_from_file(`${this.path}/${file}`);
            this._sheets.set(file, pb);
        }
        const sub = pb.new_subpixbuf(x, y, w, h);
        const content = St.ImageContent.new_with_preferred_size(w, h);
        content.set_bytes(global.stage.context.get_backend().get_cogl_context(), sub.read_pixel_bytes(),
            Cogl.PixelFormat.RGBA_8888, w, h, sub.get_rowstride());
        return new Clutter.Actor({content, opacity: 0, ...props});
    }

    // The far-away ship: one actor that moves and fades, holding the two lit
    // versions nearest the sun's direction (crossfaded) and the glowing parts.
    _startShip(layer, sky) {
        const path = Motion.shipPath(sky, Math.random);
        if (!path)
            return null;
        // ship.png: 36.5 u wide (the hull 12 u, at its right end), 6.6 u high
        const u = path.len / 12, w = 36.5 * u, h = 6.6 * u, rowH = 79, rowW = 438;
        const ship = new Clutter.Actor({width: w, height: h, opacity: 0,
            pivot_point: new Graphene.Point({x: 30 / 36.5, y: 0.5}),
            rotation_angle_z: path.heading * 180 / Math.PI});
        const lit = [];
        for (let i = 0; i < Motion.SHIP_LIGHTS; i++) {
            lit.push(this._piece('ship.png', [0, i * rowH, rowW, rowH], {width: w, height: h}));
            ship.add_child(lit[i]);
        }
        const glow = this._piece('ship.png', [0, Motion.SHIP_LIGHTS * rowH, rowW, rowH], {width: w, height: h, opacity: 255});
        ship.add_child(glow);
        layer.add_child(ship);
        let below = -1;
        return {
            actor: ship,
            path,
            sky,
            react: {kind: 'ship', ...path, sun: sky.sun},
            step: t => {
                const m = Motion.ship(path, t, sky.sun);
                // the hull's centre (x = 0 u) sits at the point on its way
                ship.set_position(m.x - 30 * u, m.y - h / 2);
                ship.opacity = Math.round(255 * m.opacity);
                const [a, b, f] = m.light;
                if (below !== a) {
                    lit.forEach(x => (x.opacity = 0));
                    ship.set_child_below_sibling(lit[a], null);
                    ship.set_child_above_sibling(lit[b], lit[a]);
                    below = a;
                }
                lit[a].opacity = 255;                    // opaque hull below ...
                lit[b].opacity = Math.round(255 * f);    // ... the next one over it
                return !m.done;
            },
        };
    }

    // The nova: halo and spikes in white, pink and red (crossfaded as it
    // cools) and the shell, over one of the picture's stars.
    _startNova(layer, sky, monitor) {
        if (!this._stars)
            return null;
        // the stars where they are now; the nova stays on its star as it drifts
        const l = this._layers.find(x => x.layer === layer);
        const now = l.stars.filter(s => s.sprite.visible && s.sprite.opacity > 0);
        const at = Motion.novaStar(sky, monitor, this._info,
            {cell: this._stars.cell, stars: now.map(s => [...this._pic(s.sprite, monitor), ...s.star.slice(2)])}, Math.random);
        if (!at)
            return null;
        const host = now[at[2]].sprite;
        const cell = 70, px = 280;
        const make = i => {
            const a = this._piece('nova.png', [i * px, 0, px, px], {width: cell, height: cell,
                x: at[0] - cell / 2, y: at[1] - cell / 2, pivot_point: new Graphene.Point({x: 0.5, y: 0.5})});
            return a;
        };
        const group = new Clutter.Actor();
        const ring = make(6), halos = [0, 1, 2].map(make), spikes = [3, 4, 5].map(make);
        for (const a of [ring, ...halos, ...spikes])
            group.add_child(a);
        layer.add_child(group);
        const c0 = [host.x, host.y], react = {kind: 'nova', x: at[0], y: at[1]};
        return {
            actor: group,
            at,
            sky,
            react,
            step: t => {
                const n = Motion.nova(t);
                group.set_position(host.x - c0[0], host.y - c0[1]);
                react.x = at[0] + host.x - c0[0];
                react.y = at[1] + host.y - c0[1];
                halos.forEach((a, i) => {
                    a.set_scale(n.haloScale, n.haloScale);
                    a.opacity = Math.round(255 * n.haloAlpha * n.colours[i]);
                });
                spikes.forEach((a, i) => {
                    a.set_scale(n.spikeScale, n.spikeScale);
                    a.opacity = Math.round(255 * n.spikeAlpha * n.colours[i]);
                });
                ring.set_scale(n.ringScale, n.ringScale);
                ring.rotation_angle_z = n.ringAngle;
                ring.opacity = Math.round(255 * n.ringAlpha);
                return !n.done;
            },
        };
    }

    // A star picture's place back in picture px (for novaStar, which wants
    // places as in stars.json).
    _pic(sprite, m) {
        const c = Motion.cover(m, this._info.image);
        return [(m.x + sprite.x + sprite.width / 2 - c.x) / c.scale, (m.y + sprite.y + sprite.height / 2 - c.y) / c.scale];
    }

    // The black hole: its pictures in a frame tilted with its disc (and
    // mirrored for which side comes towards us), and under the stars the
    // bending of space, if the lens effect can be made.
    _startHole(layer, sky, monitor, opts, screen) {
        const plan = opts.plan ?? Motion.holePlan(sky, Math.random);   // opts.plan: tests, the same spot again
        if (!plan)
            return null;
        const {x, y, R, L} = plan;
        const size = Motion.HOLE_CELL * R, px = 240;
        const frame = new Clutter.Actor({width: size, height: size, x: x - size / 2, y: y - size / 2,
            pivot_point: new Graphene.Point({x: 0.5, y: 0.5}),
            rotation_angle_z: plan.tilt * 180 / Math.PI, scale_x: plan.dir});
        const cellAt = i => this._piece('hole.png', [i * px, 0, px, px], {width: size, height: size,
            pivot_point: new Graphene.Point({x: 0.5, y: 0.5})});
        const N = Motion.HOLE_PHASES;
        const glow = cellAt(0), back = [...Array(N).keys()].map(i => cellAt(1 + i));
        const shadow = cellAt(1 + N), ring = cellAt(2 + N), front = [...Array(N).keys()].map(i => cellAt(3 + N + i));
        for (const a of [glow, ...back, shadow, ring, ...front])
            frame.add_child(a);
        layer.add_child(frame);
        // the bending: a copy of this screen's background in a 2 L square,
        // below the stars, drawn through the lens effect
        let lens = null, effect = null;
        if (opts.lens !== false) {
            try {
                const bgs = Main.layoutManager._backgroundGroup.get_children()
                    .filter(c => c instanceof Meta.BackgroundActor && c.monitor === screen);
                const source = bgs[bgs.length - 1];
                if (source) {
                    lens = new Clutter.Actor({x: x - L, y: y - L, width: 2 * L, height: 2 * L, clip_to_allocation: true, visible: false});
                    lens.add_child(new Clutter.Clone({source, x: -(x - L), y: -(y - L), width: monitor.width, height: monitor.height}));
                    // the background still has the stars where the picture
                    // has them; they drift elsewhere (ticket 09), so their sky
                    // pictures cover them in the lens too
                    for (const st of this._layers[screen]?.stars ?? []) {
                        if (!st.dark)
                            continue;
                        // (those near the sun sit in the bending ring's square)
                        const p = st.dark.get_parent() === layer ? null : st.dark.get_parent();
                        const d = {x: st.dark.x + (p?.x ?? 0), y: st.dark.y + (p?.y ?? 0), width: st.dark.width, height: st.dark.height};
                        if (d.x + d.width > x - L && d.y + d.height > y - L && d.x < x + L && d.y < y + L)
                            lens.add_child(new Clutter.Actor({content: st.dark.content, x: d.x - (x - L), y: d.y - (y - L), width: d.width, height: d.height}));
                    }
                    effect = new LensEffect();
                    lens.add_effect(effect);
                    layer.insert_child_at_index(lens, 0);
                }
            } catch (e) {
                console.warn(`living-wallpaper: the black hole shows without bending: ${e}`);
                lens?.destroy();
                lens = effect = null;
            }
        }
        const fade = (list, [a, b, f], k) => list.forEach((c, i) =>
            (c.opacity = Math.round(255 * k * (i === a ? 1 - f : i === b ? f : 0))));
        return {
            actor: frame,
            extra: lens,
            lens: !!effect,
            plan,
            sky,
            react: {kind: 'hole', ...plan},
            step: t => {
                const h = Motion.hole(t);
                if (lens) {
                    lens.visible = h.bend > 0;
                    if (h.bend > 0)
                        effect.setValues(h.mag, h.bend, R / L);
                }
                glow.opacity = Math.round(255 * h.lit);
                fade(back, h.phase, h.lit);
                fade(front, h.phase, h.lit);
                shadow.set_scale(Math.max(0.001, h.core), Math.max(0.001, h.core));
                shadow.opacity = h.core > 0 ? 255 : 0;
                ring.set_scale(Math.max(0.001, h.core), Math.max(0.001, h.core));
                ring.opacity = Math.round(255 * h.lit);
                return !h.done;
            },
        };
    }

    // The shooting star: one stretched, turned and faded streak picture,
    // its head at the right end.
    _startMeteor(layer, sky) {
        const path = Motion.meteorPath(sky, Math.random);
        if (!path)
            return null;
        const actor = new St.Widget({
            style: `background-image: url("file://${this.path}/streak.png"); background-size: cover;`,
            width: path.len, height: 6,
            pivot_point: new Graphene.Point({x: 1, y: 0.5}),
            rotation_angle_z: path.angle * 180 / Math.PI,
            opacity: 0,
        });
        layer.add_child(actor);
        return {
            actor,
            path,
            sky,
            react: {kind: 'meteor', ...path},
            step: t => {
                const m = Motion.meteor(path, t);
                actor.set_position(m.hx - path.len, m.hy - 3);
                actor.scale_x = Math.max(0.001, m.tail / path.len);
                actor.opacity = Math.round(255 * m.opacity);
                // the stars it passed still glow a moment after
                return t < path.dur + Motion.METEOR_AFTER;
            },
        };
    }

    _draw(runningOnly = false) {
        for (const [i, l] of this._layers.entries()) {
            const ev = this._event?.screen === i && this._event.react ? this._event : null;
            if (runningOnly && l.mode === 'stopped')
                continue;
            if (l.rim) {
                const r = Motion.rim(l.t);
                // the square's side in pixels, as the effect draws it (the screen's scale)
                l.rim.effect.setValues(r.phase, r.amp / Motion.RIM_Q, 1 / Motion.RIM_Q, l.rim.actor.width * l.monitor.geometry_scale);
            }
            const now = Motion.corona(l.t);
            l.copies.forEach((copy, i) => {
                copy.rotation_angle_z = now[i].angle;
                copy.opacity = now[i].opacity;
                copy.set_scale(now[i].scale, now[i].scale);
            });
            if (runningOnly && !ev && !Motion.starsDue(l.t, l.starT))
                continue;
            l.starT = l.t;
            const fadeIn = Motion.starFadeIn(l.t), dark = Math.round(255 * fadeIn);
            const c = Motion.cover(l.monitor, this._info.image);
            for (const s of l.stars) {
                if (s.dark && s.dark.opacity !== dark)
                    s.dark.opacity = dark;
                const at = Motion.starAt(s.arc, this._info.disc, this._stars.ridge, l.t, this._info.image);
                const box = at.fade > 0 ? Motion.starBox(l.monitor, this._info.image, [at.x, at.y], this._stars.cell, c) : null;
                if (!box) {
                    s.sprite.visible = s.glow.visible = false;
                    continue;
                }
                const tw = Motion.twinkle(l.t, s.star);
                // an event playing here may move it, light it up or hide it
                const half = box.size / 2;
                const re = ev ? Motion.reactionIn(ev.sky, ev.react, ev.t, [box.x + half, box.y + half]) : null;
                const x = box.x + (re?.dx ?? 0), y = box.y + (re?.dy ?? 0), show = re?.show ?? 1;
                s.sprite.set_position(x, y);
                s.glow.set_position(x, y);
                // dimmer: less of the star; brighter: the star once more, in
                // part, and above that a little larger
                const light = tw.bright / 255 + (re?.glow ?? 0);
                const grow = 1 + 0.35 * Math.min(2, Math.max(0, light - 1));
                if (s.grow !== grow) {
                    s.grow = grow;
                    s.sprite.set_scale(grow, grow);
                    s.glow.set_scale(grow, grow);
                }
                // a picture at opacity 0 is hidden, so the Shell skips it
                s.sprite.opacity = Math.round(255 * fadeIn * at.fade * show * (1 - tw.dark / 255));
                s.glow.opacity = Math.round(255 * Math.min(1, light) * fadeIn * at.fade * show);
                s.sprite.visible = s.sprite.opacity > 0;
                s.glow.visible = s.glow.opacity > 0;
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
        for (const r of this._mirrors ?? [])
            r.clone.source = null;
        for (const {layer} of this._layers)
            layer.destroy();
        this._layers = [];
        // an event's actor went with its layer
        this._event = null;
        if (this._sched)
            this._sched = Motion.eventDone(this._sched);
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
        this._clearCheckTimer();
        this._cost = null;
        for (const [obj, id] of this._signals)
            obj.disconnect(id);
        this._signals = [];
        this._indicator?.quickSettingsItems.forEach(i => i.destroy());
        this._indicator?.destroy();
        this._indicator = this._toggle = this._settings = null;
        this._bg = this._iface = this._info = null;
        for (const [proto, name, orig] of this._patches)
            proto[name] = orig;
        this._patches = [];
        const mirrors = [...this._mirrors];
        this._mirrors = null;
        for (const r of mirrors) {
            r.clone.destroy();
            delete r.parent._beslintuMirror;
        }
        this._stars = this._starContents = this._starSheet = this._arcs = null;
        this._sheets = null;
    }
}
