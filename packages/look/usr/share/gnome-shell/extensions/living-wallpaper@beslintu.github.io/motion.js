// The living wallpaper's decisions (spec 020), with no GNOME imports, so the
// release test can check them with plain gjs (tests/living-wallpaper.js).
// extension.js only reads settings and the screens, calls these and moves
// actors.

// Beslintu's eclipse wallpaper: the desktop's and the lock screen's file are
// the same picture.
const ECLIPSE_DIR = '/usr/share/backgrounds/beslintu/';
const ECLIPSE_FILES = ['beslintu-eclipse.jpg', 'beslintu-eclipse-lock.jpg'];

export const FPS = 20;   // round 3: at 10 the drifting stars and the swelling corona stepped visibly
// The stars move 10 times a second (under half a pixel a step at their
// speed), the sun 20: the stars are spread over the whole screen, so each of
// their steps redraws all of it, while the sun is a small part. While an
// event plays on a screen its stars move every frame, so they react smoothly.
export const STAR_FPS = 10;
// (At 12 fps, on battery, a frame is longer than 75 ms, so they move every frame.)
export function starsDue(t, last) {
    return last === undefined || t < last || t - last >= 0.75 * 1000 / STAR_FPS;
}

// The wallpaper in effect: GNOME uses picture-uri-dark under the dark style.
export function wallpaperInEffect({colorScheme, uri, uriDark}) {
    return colorScheme === 'prefer-dark' && uriDark ? uriDark : uri;
}

export function isEclipse(uri) {
    if (typeof uri !== 'string')
        return false;
    const path = localPath(uri);
    return ECLIPSE_FILES.some(f => path === ECLIPSE_DIR + f);
}

// Another file can hold the same picture: the owner's own version with a
// name on it, made by the same generator. It counts when it is the eclipse's
// size and the area around its sun, in grey at 1/20 size, matches Beslintu's
// fingerprint (corona.json) closely. Same picture: about 1-3 apart; the older
// versions with another corona: 10 or more; other wallpapers: 30 or more.
export const LOOKALIKE_LIMIT = 5;

// Grey (as Pillow's "L": 299/587/114) of a box of an RGB(A) pixel buffer.
export function greyBox(px, rowstride, channels, [bx, by, bw, bh]) {
    const out = new Array(bw * bh);
    for (let y = 0; y < bh; y++) {
        for (let x = 0; x < bw; x++) {
            const i = (by + y) * rowstride + (bx + x) * channels;
            out[y * bw + x] = Math.floor((px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000);
        }
    }
    return out;
}

export function sameSize(size, image) {
    return !!size && size[0] === image[0] && size[1] === image[1];
}

export function matchesFingerprint(grey, fingerprint) {
    const want = fingerprint.grey;
    if (!grey || grey.length !== want.length)
        return false;
    let sum = 0;
    for (let i = 0; i < want.length; i++)
        sum += Math.abs(grey[i] - want[i]);
    return sum / want.length <= LOOKALIKE_LIMIT;
}

// Whether the layer exists at all: only on Beslintu's eclipse (or a file
// found to hold the same picture: `lookalike`), shown as GNOME's "zoom" (the
// only layout the animation can line up with), and not turned off.
// `wallpaperMode` is the Wallpaper tile's step in effect (spec 030).
export function shows({enabled = true, wallpaperMode = 'normal', wallpaper, options, lookalike = false}) {
    return !!enabled && wallpaperMode !== 'off' && options === 'zoom' && (isEclipse(wallpaper) || lookalike);
}

// ---- The Wallpaper tile and the cost check (spec 030) ------------------------
// The tile in the top-right menu cycles Off, Normal, Fast. Until the user has
// picked a step (`chosen` null), the cost check decides: Off where the
// wallpaper is too heavy for the PC, else Normal.
export const MODES = ['off', 'normal', 'fast'];
export function nextMode(m) {
    const i = MODES.indexOf(m);
    return i < 0 ? 'normal' : MODES[(i + 1) % MODES.length];
}

export function effectiveMode(chosen, tooHeavyHere) {
    if (MODES.includes(chosen))
        return chosen;
    return tooHeavyHere ? 'off' : 'normal';
}

// The tile: lit unless Off; the subtitle says the step, and why when the
// check turned it off.
export function tile(m, byCheck) {
    if (m === 'off')
        return {checked: false, subtitle: byCheck ? 'Off (too heavy)' : 'Off'};
    return {checked: true, subtitle: m === 'fast' ? 'Fast' : 'Normal'};
}

// Fast: every movement 1.5 x as fast and the events twice as often; the
// frame rate stays, so it costs about the same as Normal.
export function pace(m) {
    return m === 'fast' ? {clock: 1.5, events: 2} : {clock: 1, events: 1};
}

// The cost check: gnome-shell's own CPU time (ticks at `hz`) over `seconds`
// with the wallpaper running, then as long paused. The difference, as a
// share of one core, is what the wallpaper costs here. Above MAX_COST it is
// too heavy: at 20 frames a second that is 7.5 ms of the Shell's time a
// frame (the NUC: about 32 %).
export const MAX_COST = 0.15;
export const CHECK_SECONDS = 15;
export function cost(runningTicks, pausedTicks, seconds, hz = 100) {
    if (!(seconds > 0))
        return 0;
    return Math.max(0, runningTicks - pausedTicks) / hz / seconds;
}

export function tooHeavy(c) {
    return c > MAX_COST;
}

// One screen's mode: 'stopped', 'slow' or 'full'. Stopped whenever nobody can
// see the desktop there (`covered`: a maximized or full-screen window on that
// screen's active workspace; the screen shield or lock screen; a blanked
// screen) and on the power saver profile; slow on battery. The overview and a
// workspace switch (`overview`) show every workspace's wallpaper, with a copy
// of the layer, so then a covered screen runs too.
export function mode({covered = false, overview = false, locked = false, blanked = false,
    onBattery = false, profile = null, measuring = false, ...wallpaper}) {
    if (!shows(wallpaper) || (covered && !overview) || locked || blanked || profile === 'power-saver' || measuring)
        return 'stopped';
    return onBattery ? 'slow' : 'full';
}

// Every screen's mode; `covered` has one entry per screen.
export function screenModes(state, covered) {
    return covered.map(c => mode({...state, covered: c}));
}

// Frames a second for a mode, and the timer's rate for all screens at once
// (battery and power profile are the same for every screen); 0 = no timer.
// On battery ("slow") the frames are as smooth as on power (at 5 fps the
// corona jerked, round 3); only the events come half as often.
// On battery 12 (round 3b): what costs power is how often the screen is
// redrawn at all, about 0.04 W a frame per second on this laptop (5 fps
// 0.13 W, 20 fps 0.8 W), so 12 keeps it under the owner's 0.5 W while the
// sun stays smoother than the 5 fps the owner disliked.
export const BATTERY_FPS = 12;
export const RATES = {full: FPS, slow: BATTERY_FPS, stopped: 0};
export function rate(modes) {
    return Math.max(0, ...modes.map(m => RATES[m] ?? 0));
}

// How often rare events come, against the full rate (ticket 04 uses it).
export function eventRate(m) {
    return {full: 1, slow: 0.5}[m] ?? 0;
}

// Which screens have their desktop hidden. `windows`: what extension.js reads
// from Mutter, one entry per window: {monitor, normal, onActiveWorkspace,
// minimized, maximized, fullscreen}. Only normal windows count (not DING's
// desktop window, docks or popups).
export function coveredScreens(screens, windows) {
    const covered = new Array(screens).fill(false);
    for (const w of windows) {
        if (w.normal && w.onActiveWorkspace && !w.minimized && (w.maximized || w.fullscreen) &&
            w.monitor >= 0 && w.monitor < screens)
            covered[w.monitor] = true;
    }
    return covered;
}

// A screen's animation clock moves on only while it runs, by the real time
// between frames but never more than MAX_STEP: after a pause (a window
// covered it, the laptop slept) it carries on from where it stopped.
export const MAX_STEP = 250;
// `speed`: Fast's clock (pace()).
export function advance(t, dt, speed = 1) {
    return t + Math.min(Math.max(dt, 0), MAX_STEP) * speed;
}

// A wallpaper setting's local file path, or null (not a local file).
export function localPath(uri) {
    if (typeof uri !== 'string' || !uri)
        return null;
    if (uri.startsWith('/'))
        return uri;
    if (uri.startsWith('file://'))
        return decodeURI(uri.slice('file://'.length));
    return null;
}

// Where the wallpaper lies on a screen under "zoom": scaled to cover the
// screen, centred, the rest cut off.
export function cover(screen, image) {
    const scale = Math.max(screen.width / image[0], screen.height / image[1]);
    return {
        scale,
        x: screen.x + (screen.width - image[0] * scale) / 2,
        y: screen.y + (screen.height - image[1] * scale) / 2,
    };
}

// Where a screen's layer goes in a box of another shape (the overview's
// workspace background, w x h), which GNOME fills with the picture as "zoom"
// does: scaled evenly and centred, so the sun stays round.
export function coverCopy(screen, image, w, h) {
    const k = cover({x: 0, y: 0, width: w, height: h}, image).scale / cover(screen, image).scale;
    const width = screen.width * k, height = screen.height * k;
    return {x: (w - width) / 2, y: (h - height) / 2, width, height};
}

// The corona copy's square on a screen, relative to the screen's corner.
export function coronaBox(screen, info) {
    const c = cover(screen, info.image);
    const size = info.size * c.scale;
    return {
        x: c.x - screen.x + info.disc[0] * c.scale - size / 2,
        y: c.y - screen.y + info.disc[1] * c.scale - size / 2,
        size,
    };
}

// The two turning copies of the corona at time t (ms): angle in degrees,
// opacity 0..255 and scale. Round 3 (the owner found round 2's "Middle" too
// faint to notice without looking for it): the rays turn 240°/min, a second
// copy the other way at 0.6 x the speed and 0.7 x the strength, breathing
// ±55 % over 5 s (x 0.7, so the first copy is fully there at the top of
// each breath), and growing with each breath, the first copy by up to 8 %,
// the second by 4 %: the corona swells and settles, seen from the corner of
// the eye. The picture's disc is transparent, so the black disc stays.
// The copies fade in over the first 3 s, so the start looks exactly like the
// still picture.
const RAYS = 240, STRENGTH = 0.7, BREATH = 0.55, BREATH_MS = 5000, FADE_IN_MS = 3000;
const COPIES = [[1, 1, 0.08], [-0.6, 0.7, 0.04]];   // speed, strength, growth
export function corona(t) {
    const b = Math.sin(2 * Math.PI * t / BREATH_MS), breath = 1 + BREATH * b;
    const fade = Math.min(1, Math.max(0, t / FADE_IN_MS));
    return COPIES.map(([speed, k, grow]) => ({
        angle: ((speed * RAYS * t / 60000) % 360 + 360) % 360,
        opacity: Math.round(255 * fade * Math.min(1, STRENGTH * k * breath)),
        scale: 1 + grow * (1 + b) / 2,
    }));
}

// The ring round the disc ripples (round 3): in a square 2 x RIM_Q disc radii
// round the sun, GNOME's own background is drawn bent just outside the
// disc's edge, by a slow wave of three and five lobes turning round it, up
// to RIM_AMP disc radii, with a soft light running round it. The edge itself
// never moves, so the disc stays a perfect circle, and it is the picture's
// own single ring that ripples, so no copy is drawn beside it. Fades in like
// everything else.
export const RIM_Q = 1.3, RIM_AMP = 0.025;
export function rim(t) {
    return {phase: t / 1000 * 0.8, amp: RIM_AMP * Math.min(1, Math.max(0, t / FADE_IN_MS))};
}

// The picture's own brightest stars (stars.json, made by
// scripts/make-living-wallpaper) twinkle where they are: each has a "bright"
// and a "dark" picture over it; at opacity a the star shows (1 + a) or
// (1 - a) times its own light. Each star has its own slow rhythm (the
// prototype's: two sines, 0.6 strength), weaker near the corona's glare, and
// fades in over the first 3 s like the corona, so the start is the still
// picture. (Since ticket 09 the stars also drift: starArc, starAt.)
export const TWINKLE = 0.6;
// How far the stars' pictures have faded in (0..1), the first 3 s.
export function starFadeIn(t) {
    return Math.min(1, Math.max(0, t / FADE_IN_MS));
}
export function twinkle(t, [, , near, f, ph]) {
    const fade = Math.min(1, Math.max(0, t / FADE_IN_MS));
    const s = t / 1000;
    const a = TWINKLE * 0.75 * near * fade * Math.sin(f * s + ph) * Math.sin(f * 0.37 * s + ph * 2);
    return {bright: Math.round(255 * Math.max(0, a)), dark: Math.round(255 * Math.max(0, -a))};
}

// The stars drift (ticket 09): they swirl clockwise round the sun, every star
// at the same speed, STAR_SPEED picture px a second (round 3: about 3 px/s on
// a 3440x1440 screen, so it is seen without looking for it; the stars near
// the sun go round in a few minutes, the far ones in about an hour). A star
// keeps its distance from the sun. Only the parts of its circle on the picture and above the hills
// count: where it sinks behind the hills it fades out, where it leaves the
// picture (always off screen, since the picture covers the screen) it just
// goes on, and it comes back where its circle next rises out of the hills or
// comes back onto the picture, so the sky never empties. Picture px.
export const STAR_SPEED = 6;
const RIDGE_HIDE = 16, RIDGE_FADE = 12, ARC_STEP = 0.002;   // px above the ridge: gone / fading
// The ridge's height at x, between its samples (every ridge.step px) a
// straight line, so nothing following it jumps.
export function ridgeY(ridge, x) {
    const n = ridge.y.length, f = Math.min(n - 1, Math.max(0, x / ridge.step)), i = Math.min(n - 2, Math.floor(f));
    return ridge.y[i] + (ridge.y[i + 1] - ridge.y[i]) * (f - i);
}
// A star's circle, worked out once per star: its distance r and the parts
// of it in the sky (angles, y down, so growing angles turn clockwise) laid
// end to end, `total` long, the star at `s0` along them at t=0.
export function starArc([x, y], [cx, cy], ridge, [w] = [Infinity], cell = 25) {
    const r = Math.hypot(x - cx, y - cy), th0 = Math.atan2(y - cy, x - cx);
    const sky = th => {
        const px = cx + r * Math.cos(th), py = cy + r * Math.sin(th);
        return py < ridgeY(ridge, px) - RIDGE_HIDE && py > -cell && px > -cell && px < w + cell;
    };
    // sample the circle from th0 round once, so th0 starts the first part
    const n = Math.ceil(2 * Math.PI / ARC_STEP), step = 2 * Math.PI / n;
    const parts = [];
    let open = null;
    for (let k = 0; k <= n; k++) {
        const th = th0 + k * step, inSky = k === 0 || k === n ? sky(th0) : sky(th);
        if (inSky && open === null)
            open = th;
        if ((!inSky || k === n) && open !== null) {
            parts.push([open, inSky ? th : th - step]);
            open = null;
        }
    }
    if (!parts.length)
        return {r, th0, parts: [], total: 0, s0: 0};
    // each end exactly where the circle meets the hills or the picture's edge
    const edge = (inside, outside) => {
        for (let k = 0; k < 30; k++) {
            const m = (inside + outside) / 2;
            if (sky(m))
                inside = m;
            else
                outside = m;
        }
        return inside;
    };
    for (const part of parts) {
        if (part[0] !== th0)
            part[0] = edge(part[0], part[0] - step);
        if (part[1] < th0 + 2 * Math.PI - step / 2)
            part[1] = edge(part[1], part[1] + step);
    }
    // the part round th0 was cut in two at th0: join its end back to its start
    if (parts.length > 1 && parts[0][0] === th0 && parts[parts.length - 1][1] >= th0 + 2 * Math.PI - step * 1.5) {
        const last = parts.pop();
        parts[0] = [last[0] - 2 * Math.PI, parts[0][1]];
    } else if (parts.length === 1 && parts[0][1] - parts[0][0] >= 2 * Math.PI - step * 1.5) {
        return {r, th0, parts: [[th0, th0 + 2 * Math.PI]], total: 2 * Math.PI, s0: 0, whole: true};
    }
    const total = parts.reduce((a, [p, q]) => a + q - p, 0);
    return {r, th0, parts, total, s0: th0 - parts[0][0]};
}
// Where the star is at time t (ms) and how much of it shows (0..1: fading
// near the hills, 0 off the picture).
export function starAt(arc, [cx, cy], ridge, t, [w, h] = [Infinity, Infinity]) {
    const {r, parts, total} = arc;
    let th = arc.th0, toEnd = Infinity;
    if (total > 0) {
        let s = (((arc.s0 + STAR_SPEED * t / 1000 / r) % total) + total) % total;
        for (const [p, q] of parts) {
            if (s <= q - p) {
                th = p + s;
                toEnd = arc.whole ? Infinity : Math.min(s, q - p - s) * r;
                break;
            }
            s -= q - p;
        }
    }
    const x = cx + r * Math.cos(th), y = cy + r * Math.sin(th);
    if (x < 0 || x >= w || y < 0 || y >= h)
        return {x, y, fade: 0};
    // and to nothing over the last 60 px of each part of its way, so passing on
    // to the next part never shows (a frame's step reaches into the fade)
    const fade = arc.whole ? 1 : Math.min(1, Math.max(0, (ridgeY(ridge, x) - RIDGE_HIDE - y) / RIDGE_FADE), toEnd / 60);
    return {x, y, fade};
}

// A star's square on a screen, relative to the screen's corner, or null when
// the picture's "zoom" cuts that star off this screen.
export function starBox(screen, image, [x, y], cell, c = cover(screen, image)) {
    const size = cell * c.scale;
    const box = {x: c.x - screen.x + x * c.scale - size / 2, y: c.y - screen.y + y * c.scale - size / 2, size};
    if (box.x + size <= 0 || box.y + size <= 0 || box.x >= screen.width || box.y >= screen.height)
        return null;
    return box;
}

// Where star i's two pictures are in stars.png: rows of `cols` stars, each
// row of stars a "bright" row of cells (since ticket 09 the star alone, on
// transparent) over a "dark" one (the sky behind it).
export function starCells(i, cols, cell) {
    const x = (i % cols) * cell, y = Math.floor(i / cols) * 2 * cell;
    return {bright: [x, y], dark: [x, y + cell]};
}

// ---- Rare events (ticket 04) ------------------------------------------------
// One at a time, on average every EVENT_EVERY ms (0.5-1.5 x), by weight. Only
// the events that exist so far can be picked (`available`). The wait only
// counts down while a screen runs, at half the pace on battery (eventRate).
export const EVENT_EVERY = 25000;      // round 2 ("Middle"); was 60 s
export const EVENT_WEIGHTS = {ship: 3, meteor: 3, nova: 2, hole: 1};
// Events that move across the sky want a smoother frame rate while they last.
export const MOVING = ['ship', 'meteor'];
export const MOVING_FPS = 30;

// A small seeded random source (mulberry32): the same seed, the same sky.
export function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function nextWait(rand) {
    return EVENT_EVERY * (0.5 + rand());
}

export function pickEvent(rand, available = Object.keys(EVENT_WEIGHTS)) {
    const kinds = available.filter(k => EVENT_WEIGHTS[k]);
    if (!kinds.length)
        return null;
    let r = rand() * kinds.reduce((n, k) => n + EVENT_WEIGHTS[k], 0);
    for (const k of kinds) {
        r -= EVENT_WEIGHTS[k];
        if (r < 0)
            return k;
    }
    return kinds[kinds.length - 1];
}

// The scheduler's state is {wait, busy}; busy while an event plays (the
// extension sets it back with eventDone). Returns the new state and the event
// to start now, if any: {kind, screen}, on one of the running screens.
export function scheduler(rand) {
    return {wait: nextWait(rand), busy: false};
}

// `speed`: Fast's events factor (pace()).
export function schedulerTick(s, dt, modes, rand, available, speed = 1) {
    const running = modes.map((m, i) => [m, i]).filter(([m]) => m !== 'stopped');
    if (s.busy || !running.length)
        return {s, event: null};
    const wait = s.wait - Math.max(0, dt) * speed * Math.max(...running.map(([m]) => eventRate(m)));
    if (wait > 0)
        return {s: {...s, wait}, event: null};
    const kind = pickEvent(rand, available);
    if (!kind)
        return {s: {...s, wait: nextWait(rand)}, event: null};
    const screen = running[Math.min(running.length - 1, Math.floor(rand() * running.length))][1];
    return {s: {wait: nextWait(rand), busy: true}, event: {kind, screen}};
}

export function eventDone(s) {
    return {...s, busy: false};
}

// The frame rate with an event playing: smoother while something moves,
// never while every screen is stopped.
export function rateWith(modes, event) {
    const base = rate(modes);
    if (!base || !event || !MOVING.includes(event))
        return base;
    return MOVING_FPS;
}

// ---- Where events may go: the sky of one screen ------------------------------
// In the screen's own coordinates (logical pixels from its corner): the sun's
// centre and radius, and the hills' top edge, from the picture's mapping.
export function sky(screen, info, ridge) {
    const c = cover(screen, info.image);
    const [dx, dy, dr] = info.disc;
    const ox = c.x - screen.x, oy = c.y - screen.y;
    return {
        w: screen.width, h: screen.height,
        sun: {x: ox + dx * c.scale, y: oy + dy * c.scale, r: dr * c.scale},
        ridgeAt: x => oy + ridgeY(ridge, (x - ox) / c.scale) * c.scale,
    };
}

// Is this point in open sky: on the screen, clear of the sun (and its glare)
// and above the hills, each by `margin`?
export function inSky(s, x, y, margin) {
    return x >= margin && y >= margin && x <= s.w - margin &&
        Math.hypot(x - s.sun.x, y - s.sun.y) >= s.sun.r * 1.3 + margin &&
        y <= s.ridgeAt(x) - margin;
}

// A random point in open sky, or null when none is found.
export function skyPoint(s, rand, margin) {
    for (let i = 0; i < 200; i++) {
        const x = margin + rand() * (s.w - 2 * margin), y = margin + rand() * (s.h - 2 * margin);
        if (inSky(s, x, y, margin))
            return [x, y];
    }
    return null;
}

// ---- The shooting star -------------------------------------------------------
// From the prototype: a short streak, 0.8-1.3 s, flying away from the sun at
// 15-40° below level, over 180-380 px, its tail 70-130 px long. The whole path
// stays in open sky, or there is no shooting star (null).
export function meteorPath(s, rand) {
    for (let i = 0; i < 50; i++) {
        const p = skyPoint(s, rand, 40);
        if (!p)
            return null;
        const [x, y] = p, away = x < s.sun.x ? -1 : 1;
        const tilt = (15 + rand() * 25) * Math.PI / 180;
        const angle = away > 0 ? tilt : Math.PI - tilt;
        const path = {x, y, angle, dist: 180 + rand() * 200, len: 70 + rand() * 60, dur: 800 + rand() * 500};
        const ends = [0, 0.25, 0.5, 0.75, 1].map(k => meteor(path, k * path.dur));
        if (ends.every(m => inSky(s, m.hx, m.hy, 8) && inSky(s, m.tx, m.ty, 8)))
            return path;
    }
    return null;
}

// The streak at time t (ms) after it starts: head and tail, and its opacity
// (0..1, rising and falling); done when t passes dur.
export function meteor(p, t) {
    const k = Math.min(1, Math.max(0, t / p.dur)), e = 1 - (1 - k) ** 2;
    const hx = p.x + Math.cos(p.angle) * p.dist * e, hy = p.y + Math.sin(p.angle) * p.dist * e;
    const tail = p.len * Math.min(1, k * 3);
    return {
        hx, hy,
        tx: hx - Math.cos(p.angle) * tail, ty: hy - Math.sin(p.angle) * tail,
        tail,
        opacity: Math.sin(Math.PI * k),
        done: t >= p.dur,
    };
}

// ---- The far-away ship (ticket 05) -------------------------------------------
// From the prototype: a small, dim craft drifting across in 55-80 s, from just
// off one edge to just off the other, a little up or down on the way, above
// or below the sun and never over it or the hills. It fades in and out over
// the first and last 6 % of its way and is at most 0.8 visible. Nothing on it
// blinks; only its lighting turns slowly towards the sun as it passes.
export const SHIP_LIGHTS = 8;   // lit versions in ship.png, light from 0°, 45°, ... in the ship's frame
export const SHIP_LEN = [13, 18];
export function shipPath(s, rand) {
    for (let i = 0; i < 50; i++) {
        const ltr = rand() < 0.5, dur = 55000 + rand() * 25000;
        const y0 = 22 + rand() * (s.h - 44);
        const y1 = Math.max(22, Math.min(s.h - 22, y0 + (rand() - 0.5) * 0.06 * s.h));
        const len = SHIP_LEN[0] + rand() * (SHIP_LEN[1] - SHIP_LEN[0]);
        const p = {x0: ltr ? -40 : s.w + 40, x1: ltr ? s.w + 40 : -40, y0, y1, dur, len};
        p.heading = Math.atan2(y1 - y0, p.x1 - p.x0);
        let ok = true;
        for (let k = 0; k <= 1 && ok; k += 0.01) {
            const x = p.x0 + (p.x1 - p.x0) * k, y = y0 + (y1 - y0) * k;
            // the whole craft and its trail (about 50 px) stay clear
            if (x > -20 && x < s.w + 20 && !inSky(s, Math.max(30, Math.min(s.w - 30, x)), y, 30))
                ok = false;
        }
        if (ok)
            return p;
    }
    return null;
}

export function ship(p, t, sun) {
    const k = Math.min(1, Math.max(0, t / p.dur));
    const x = p.x0 + (p.x1 - p.x0) * k, y = p.y0 + (p.y1 - p.y0) * k;
    const opacity = 0.8 * Math.max(0, Math.min(1, k / 0.06, (1 - k) / 0.06));
    // the sun's direction in the ship's own frame, as two neighbouring lit
    // versions and how far between them
    const a = ((Math.atan2(sun.y - y, sun.x - x) - p.heading) / (2 * Math.PI / SHIP_LIGHTS) % SHIP_LIGHTS + SHIP_LIGHTS) % SHIP_LIGHTS;
    const lo = Math.floor(a) % SHIP_LIGHTS;
    return {x, y, opacity, light: [lo, (lo + 1) % SHIP_LIGHTS, a - Math.floor(a)], done: t >= p.dur};
}

// ---- The nova (ticket 05) ------------------------------------------------------
// From the prototype: one of the picture's stars flares over 3.5 s, then fades
// (e-folding 6 s) while it cools from white to pink to deep red over 3-17 s;
// soft spikes shimmer; from 2 s a thin, uneven red shell spreads out (radius
// 0.15 -> 0.95 R, fastest first) and fades. 26 s in all, the last 3 s fading.
export const NOVA_MS = 26000;
export const NOVA_R = 34;
const smooth = v => v * v * (3 - 2 * v);
export function nova(t) {
    const age = t / 1000, end = NOVA_MS / 1000;
    const rise = Math.min(1, Math.max(0, age / 3.5));
    const b = smooth(rise) * Math.exp(-Math.max(0, age - 3.5) / 6);
    const fade = Math.max(0, Math.min(1, (end - age) / 3));
    const cool = Math.min(1, Math.max(0, (age - 3) / 14));
    // white, pink, red: weights that sum to 1
    const colours = cool < 0.5 ? [1 - cool * 2, cool * 2, 0] : [0, 2 - cool * 2, cool * 2 - 1];
    const sk = Math.max(0, (age - 2) / (end - 2));
    return {
        haloScale: (0.35 + 0.35 * b) / 0.7,     // of a halo picture 0.7 R in radius
        haloAlpha: b * fade,
        spikeScale: b * (0.85 + 0.15 * Math.sin(age * 2.3)),
        spikeAlpha: b * fade,
        colours,
        ringScale: (0.15 + 0.8 * Math.sqrt(sk)) / 0.95,   // of a ring picture 0.95 R in radius
        ringAlpha: age > 2 ? Math.sin(Math.PI * Math.min(1, sk * 1.3)) * fade : 0,
        ringAngle: age * 2,                     // the shell's lumps drift slowly round
        done: t >= NOVA_MS,
    };
}

// Which of the picture's stars may go nova on this screen: clear of the
// glare, in open sky with room for its shell. Returns [x, y] (screen) or null.
// `stars` as in stars.json, the places where the stars are now (ticket 09:
// they drift); the third value is the star's index there.
export function novaStar(s, screen, info, stars, rand) {
    const cand = [];
    for (const [i, st] of stars.stars.entries()) {
        if (st[2] < 1)
            continue;
        const box = starBox(screen, info.image, st, stars.cell);
        if (!box)
            continue;
        const x = box.x + box.size / 2, y = box.y + box.size / 2;
        if (inSky(s, x, y, NOVA_R + 10))
            cand.push([x, y, i]);
    }
    return cand.length ? cand[Math.floor(rand() * cand.length)] : null;
}

// ---- The black hole (ticket 06) ---------------------------------------------
// From the prototype, Interstellar-like, 50 s in all. Space bends first (the
// stars around the spot pushed outward, up to 1.7 x, over 10 s), the shadow
// grows from 2 s, the disc and its lensed bands light up from 6 s; it all
// goes the same way at the end. Its clumps flow round: eight prebaked phases,
// crossfaded in turn (a full turn of the pattern every 2π / 1.1 s).
export const HOLE_MS = 50000;
export const HOLE_PHASES = 8;
export const HOLE_CELL = 10;    // its pictures are 10 R square
const clamp01 = v => Math.min(1, Math.max(0, v));
export function hole(t) {
    const age = t / 1000, left = HOLE_MS / 1000 - age;
    const bend = smooth(clamp01(Math.min(age / 10, left / 10)));
    const q = ((age * 1.1 / (2 * Math.PI / HOLE_PHASES)) % HOLE_PHASES + HOLE_PHASES) % HOLE_PHASES;
    const lo = Math.floor(q) % HOLE_PHASES;
    return {
        bend,
        mag: 1 + 0.7 * bend,
        lit: smooth(clamp01(Math.min((age - 6) / 9, (left - 2) / 9))),
        core: smooth(clamp01(Math.min((age - 2) / 9, (left - 1) / 9))),
        phase: [lo, (lo + 1) % HOLE_PHASES, q - Math.floor(q)],
        done: t >= HOLE_MS,
    };
}

// Where: a spot in open sky with room for the whole bent square (6.5 R round
// it); R 10-14 px, the disc tilted up to 8°, either side the brighter one.
export function holePlan(s, rand) {
    const R = 10 + rand() * 4, L = R * 6.5;
    const p = skyPoint(s, rand, L);
    if (!p)
        return null;
    return {x: p[0], y: p[1], R, L, tilt: (-8 + rand() * 16) * Math.PI / 180, dir: rand() < 0.5 ? 1 : -1};
}

// ---- The stars react to the events (ticket 10) ------------------------------
// From the prototype (round 2, strength 1), in screen px. For the event `ev`
// ({kind, ...its plan}; a nova's x, y follow its star) at time t (ms) after it
// starts, and a star now at [x, y]: how far it is moved, how much light it
// gains (1 = once its own light again) and how much of it shows (0..1), or
// null when the event doesn't touch it. Every effect is 0 at the event's
// start and end and changes smoothly in time.
export const METEOR_AFTER = 900;   // the stars it passed still glow a moment after
const REACT_SPREAD = 3;            // a black hole reaches 3 L round it
export function reaction(ev, t, [sx, sy]) {
    switch (ev.kind) {
    case 'hole': {
        // stars are slowly drawn into a swirl, pulled in and turned round
        // it, slightly brighter, and let go again as it fades; hidden in its
        // shadow
        const {x, y, R, L, dir} = ev, D = Math.hypot(sx - x, sy - y), h = hole(t);
        if (D > REACT_SPREAD * L || h.bend <= 0)
            return null;
        const age = t / 1000;
        // nothing changes at 3 L, so a star drifting in doesn't jump
        const edge = smooth(clamp01((REACT_SPREAD * L - D) / L));
        const turn = edge * Math.min(2.2, h.bend * 0.9 * (L / Math.max(D, R)) ** 1.5) * Math.min(1, age / 20 + 0.3);
        const pull = edge * Math.max(0, Math.min(D - R * 1.15, h.bend * 0.35 * L * Math.min(1, L / D)));
        const D2 = D - pull, a = Math.atan2(sy - y, sx - x) + dir * turn;
        return {
            dx: x + D2 * Math.cos(a) - sx, dy: y + D2 * Math.sin(a) - sy,
            glow: edge * 0.6 * h.bend * Math.min(1, L / Math.max(D, 1)),
            show: clamp01((D2 - R * 1.2 * h.core) / (R * 0.3)),
        };
    }
    case 'nova': {
        // the flash's light spreads at 70 px/s from 2.5 s, lighting the stars
        // it reaches (less further out) and nudging them outward a little
        const D = Math.hypot(sx - ev.x, sy - ev.y), age = t / 1000;
        if (D > 420 || age <= 2.5 || t >= NOVA_MS)
            return null;
        const w = (age - 2.5) * 70;
        const hit = Math.exp(-(((D - w) / 35) ** 2)), fall = 1 / (1 + D / 120);
        const after = D < w ? 0.25 * Math.exp(-(w - D) / 160) : 0;
        // softly to nothing at its star, at 420 px, as it starts and ends
        const k = clamp01((D - 3) / 3) * clamp01((420 - D) / 60) * clamp01((age - 2.5) / 0.5) * Math.min(1, (NOVA_MS / 1000 - age) / 4);
        const push = 2.5 * hit * fall * k;
        return {dx: (sx - ev.x) / Math.max(D, 1) * push, dy: (sy - ev.y) / Math.max(D, 1) * push,
            glow: (2.2 * hit + after) * fall * k, show: 1};
    }
    case 'meteor': {
        // the stars within 16 px of its path flare as the head passes and
        // fade over about a second
        const ux = Math.cos(ev.angle), uy = Math.sin(ev.angle);
        const along = (sx - ev.x) * ux + (sy - ev.y) * uy, perp = Math.abs(-(sx - ev.x) * uy + (sy - ev.y) * ux);
        if (perp > 16 || along < 0 || along > ev.dist || t >= ev.dur + METEOR_AFTER)
            return null;
        // when the head passed this star (its way eases out: dist (1-(1-k)^2))
        const passed = t - ev.dur * (1 - Math.sqrt(1 - along / ev.dist));
        if (passed < -150)
            return null;
        // rising over 150 ms (from the start, for the stars it starts at)
        const flare = clamp01(Math.min(passed + 150, t) / 150) * Math.exp(-Math.max(0, passed) / 450);
        const glow = 1.4 * (1 - perp / 16) * flare * clamp01((ev.dur + METEOR_AFTER - t) / 300) * clamp01(along / 10);
        return {dx: 0, dy: 0, glow, show: 1};
    }
    case 'ship': {
        // the stars seen through its exhaust wake (120 px behind it) shimmer
        const m = ship(ev, t, ev.sun), hx = Math.cos(ev.heading), hy = Math.sin(ev.heading);
        const back = -((sx - m.x) * hx + (sy - m.y) * hy), perp = Math.abs(-(sx - m.x) * hy + (sy - m.y) * hx);
        const wide = 7 + Math.max(0, back) * 0.06;
        if (back < -6 || back > 120 || perp > wide)
            return null;
        const f = (1 - Math.max(0, back) / 120) * (1 - perp / wide) * clamp01((back + 6) / 6) * m.opacity / 0.8;
        return {dx: 0.9 * f * Math.sin(t / 90 + sx), dy: 0.9 * f * Math.cos(t / 110 + sy), glow: 0.5 * f, show: 1};
    }
    }
    return null;
}

// The same, never moving a star onto the sun or into the hills of the sky
// `s`: a move is shortened to the star's room there (its distance to the
// sun's edge, its height above the ridge, which is never steep).
export function reactionIn(s, ev, t, [sx, sy]) {
    const f = reaction(ev, t, [sx, sy]);
    if (!f)
        return null;
    const room = Math.max(0, Math.min(Math.hypot(sx - s.sun.x, sy - s.sun.y) - s.sun.r, (s.ridgeAt(sx) - sy) * 0.7) - 1);
    const len = Math.hypot(f.dx, f.dy);
    if (len > room) {
        f.dx *= room / len;
        f.dy *= room / len;
    }
    return f;
}
