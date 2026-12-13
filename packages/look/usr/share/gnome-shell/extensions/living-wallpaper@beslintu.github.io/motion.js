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

// 'full' or 'stopped'. Only on Beslintu's eclipse (or a file found to hold
// the same picture: `lookalike`), shown as GNOME's "zoom" (the only layout the
// animation can line up with). Ticket 02 adds the screens, the overview, the
// lock screen, battery and the power profile.
export function mode({enabled = true, wallpaper, options, lookalike = false}) {
    if (!enabled || options !== 'zoom' || !(isEclipse(wallpaper) || lookalike))
        return 'stopped';
    return 'full';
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
