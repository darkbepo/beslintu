// The living wallpaper's decisions (spec 020), with no GNOME imports, so the
// release test can check them with plain gjs (tests/living-wallpaper.js).
// extension.js only reads settings and the screens, calls these and moves
// actors.

// Beslintu's eclipse wallpaper: the desktop's and the lock screen's file are
// the same picture.
const ECLIPSE_DIR = '/usr/share/backgrounds/beslintu/';
const ECLIPSE_FILES = ['beslintu-eclipse.jpg', 'beslintu-eclipse-lock.jpg'];

export const FPS = 10;   // the corona turns about 1°/s: 10 frames a second look smooth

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
export function shows({enabled = true, wallpaper, options, lookalike = false}) {
    return !!enabled && options === 'zoom' && (isEclipse(wallpaper) || lookalike);
}

// One screen's mode: 'stopped', 'slow' or 'full'. Stopped whenever nobody can
// see the desktop there (`covered`: a maximized or full-screen window on that
// screen's active workspace; the overview; the screen shield or lock screen;
// a blanked screen) and on the power saver profile; slow on battery.
export function mode({covered = false, overview = false, locked = false, blanked = false,
    onBattery = false, profile = null, ...wallpaper}) {
    if (!shows(wallpaper) || covered || overview || locked || blanked || profile === 'power-saver')
        return 'stopped';
    return onBattery ? 'slow' : 'full';
}

// Every screen's mode; `covered` has one entry per screen.
export function screenModes(state, covered) {
    return covered.map(c => mode({...state, covered: c}));
}

// Frames a second for a mode, and the timer's rate for all screens at once
// (battery and power profile are the same for every screen); 0 = no timer.
export const RATES = {full: FPS, slow: FPS / 2, stopped: 0};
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
export function advance(t, dt) {
    return t + Math.min(Math.max(dt, 0), MAX_STEP);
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
// opacity 0..255. From the prototype's variant B: the rays turn 60°/min, a
// second copy the other way at 0.6 x the speed and 0.7 x the strength, both
// at 0.7 x 0.6 strength, breathing ±35 % over 7 s.
// The copies fade in over the first 3 s, so the start looks exactly like the
// still picture.
const RAYS = 60, STRENGTH = 0.7, BREATH = 0.35, BREATH_MS = 7000, FADE_IN_MS = 3000;
const COPIES = [[1, 1], [-0.6, 0.7]];
export function corona(t) {
    const breath = 1 + BREATH * Math.sin(2 * Math.PI * t / BREATH_MS);
    const fade = Math.min(1, Math.max(0, t / FADE_IN_MS));
    return COPIES.map(([speed, k]) => ({
        angle: ((speed * RAYS * t / 60000) % 360 + 360) % 360,
        opacity: Math.round(255 * fade * Math.min(1, STRENGTH * k * breath * 0.6)),
    }));
}

// The picture's own brightest stars (stars.json, made by
// scripts/make-living-wallpaper) twinkle where they are: each has a "bright"
// and a "dark" picture over it; at opacity a the star shows (1 + a) or
// (1 - a) times its own light. Each star has its own slow rhythm (the
// prototype's: two sines, 0.6 strength), weaker near the corona's glare, and
// fades in over the first 3 s like the corona, so the start is the still
// picture. Stars never move.
export const TWINKLE = 0.6;
export function twinkle(t, [, , near, f, ph]) {
    const fade = Math.min(1, Math.max(0, t / FADE_IN_MS));
    const s = t / 1000;
    const a = TWINKLE * 0.75 * near * fade * Math.sin(f * s + ph) * Math.sin(f * 0.37 * s + ph * 2);
    return {bright: Math.round(255 * Math.max(0, a)), dark: Math.round(255 * Math.max(0, -a))};
}

// A star's square on a screen, relative to the screen's corner, or null when
// the picture's "zoom" cuts that star off this screen.
export function starBox(screen, image, [x, y], cell) {
    const c = cover(screen, image);
    const size = cell * c.scale;
    const box = {x: c.x - screen.x + x * c.scale - size / 2, y: c.y - screen.y + y * c.scale - size / 2, size};
    if (box.x + size <= 0 || box.y + size <= 0 || box.x >= screen.width || box.y >= screen.height)
        return null;
    return box;
}

// Where star i's two pictures are in stars.png: rows of `cols` stars, each
// row of stars a "bright" row of cells over a "dark" one.
export function starCells(i, cols, cell) {
    const x = (i % cols) * cell, y = Math.floor(i / cols) * 2 * cell;
    return {bright: [x, y], dark: [x, y + cell]};
}
