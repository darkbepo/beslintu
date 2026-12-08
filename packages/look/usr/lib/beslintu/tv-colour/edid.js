// What Beslintu's TV colour service decides. Pure functions only (no GNOME
// imports), so the release test runs them with plain gjs (tests/tv-colour.js).

const HEADER = [0x00, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x00];
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

// The parts of an EDID the service needs, or null if it isn't one.
//   id:   maker, model and serial (bytes 8-15), the same for one TV everywhere
//   name: the display name descriptor ("SAMSUNG"), or ''
//   cta:  has a CTA-861 extension (TVs, and monitors with TV modes)
//   qs:   the CTA video capability block says RGB range is selectable
export function parseEdid(bytes) {
    if (!bytes || bytes.length < 128 || HEADER.some((b, i) => bytes[i] !== b))
        return null;
    let name = '';
    for (let i = 54; i < 126; i += 18) {
        if (bytes[i] === 0 && bytes[i + 1] === 0 && bytes[i + 3] === 0xfc)
            name = String.fromCharCode(...bytes.slice(i + 5, i + 18)).split('\n')[0].trim();
    }
    let cta = false, qs = false;
    for (let k = 1; k <= bytes[126] && 128 * (k + 1) <= bytes.length; k++) {
        const e = bytes.slice(128 * k, 128 * (k + 1));
        if (e[0] !== 0x02)
            continue;
        cta = true;
        const end = e[2];
        for (let i = 4; i < end && i < 127;) {
            const tag = e[i] >> 5, len = e[i] & 31;
            if (tag === 7 && len >= 2 && e[i + 1] === 0x00)   // video capability block
                qs ||= !!(e[i + 2] & 0x40);
            i += 1 + len;
        }
    }
    return {id: hex(bytes.slice(8, 16)), name, cta, qs};
}

// Sizes the HDMI rules treat as TV formats, which the driver sends in limited
// range by default (640x480 is the exception: full).
const TV_SIZES = new Set(['720x480', '720x576', '1280x720', '1440x480', '1440x576',
    '1920x1080', '2560x1080', '3840x2160', '4096x2160', '5120x2160', '7680x4320']);
export const isTvMode = (width, height) => TV_SIZES.has(`${width}x${height}`);

// /sys/class/drm connector directory name -> Mutter's connector name.
//   card1-HDMI-A-2 -> HDMI-2, card0-DP-1 -> DP-1, card0-eDP-1 -> eDP-1
export function mutterConnector(sysfsName) {
    return sysfsName.replace(/^card\d+-/, '').replace(/^HDMI-A-/, 'HDMI-');
}

// Mutter's colour-range values (DisplayConfig "rgb-range").
export const RANGE = {UNKNOWN: 0, AUTO: 1, FULL: 2, LIMITED: 3};

// What to do with one display:
//   'skip' leave it alone, 'full' switch to full range, 'ask' offer the check.
//   remembered: 'full' | 'auto' | undefined, the answer stored for this TV.
export function decide({builtin, rgbRange, width, height, edid, remembered}) {
    if (builtin || rgbRange !== RANGE.AUTO || !edid?.cta || !isTvMode(width, height))
        return 'skip';
    if (remembered === 'full')
        return 'full';
    if (remembered === 'auto')
        return 'skip';
    return edid.qs ? 'full' : 'ask';
}
