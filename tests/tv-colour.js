// Tests for the TV colour service's pure module (edid.js).
//   gjs -m tests/tv-colour.js [DIR]   DIR holds edid.js; default: the source tree
// Uses tests/edid-samsung-40.bin (the owner's Samsung 40" TV, 2017) next to
// this file. Prints PASS/FAIL lines and exits 1 on any failure.
import GLib from 'gi://GLib';
import system from 'system';

const here = import.meta.url.replace(/\/[^/]*$/, '').replace('file://', '');
const dir = system.programArgs[0] ?? `${here}/../packages/look/usr/lib/beslintu/tv-colour`;
const E = await import(`file://${dir}/edid.js`);

let failed = 0;
function check(name, got, want) {
    const g = JSON.stringify(got), w = JSON.stringify(want);
    if (g === w) {
        print(`PASS  ${name}`);
    } else {
        print(`FAIL  ${name}\n      got  ${g}\n      want ${w}`);
        failed++;
    }
}

const [, samsungBytes] = GLib.file_get_contents(`${here}/edid-samsung-40.bin`);
const samsung = E.parseEdid(samsungBytes);
check('Samsung TV: identity, name, CTA, no QS flag', samsung,
    {id: '4c2df70d000e0001', name: 'SAMSUNG', cta: true, qs: false});

// The same EDID with QS set in its video capability block.
const withQs = Uint8Array.from(samsungBytes);
let vcdb = -1;
for (let i = 128 + 4; i < 128 + withQs[128 + 2];) {
    const tag = withQs[i] >> 5, len = withQs[i] & 31;
    if (tag === 7 && withQs[i + 1] === 0)
        vcdb = i + 2;
    i += 1 + len;
}
check('test setup: the Samsung EDID has a video capability block', vcdb > 0, true);
withQs[vcdb] |= 0x40;
check('QS flag read from the video capability block', E.parseEdid(withQs).qs, true);

// A laptop panel: 128 bytes, no extension.
const panel = Uint8Array.from(samsungBytes.slice(0, 128));
panel[126] = 0;
check('no CTA extension: cta false, qs false', [E.parseEdid(panel).cta, E.parseEdid(panel).qs], [false, false]);
check('not an EDID: null', [E.parseEdid(new Uint8Array(128)), E.parseEdid(null), E.parseEdid(samsungBytes.slice(0, 64))],
    [null, null, null]);
const cut = samsungBytes.slice(0, 128);   // says 1 extension, but it's missing
check('extension announced but missing: no crash, no CTA', E.parseEdid(cut).cta, false);

check('TV sizes', [[1920, 1080], [3840, 2160], [1280, 720], [2560, 1440], [1920, 1200], [640, 480]]
    .map(([w, h]) => E.isTvMode(w, h)), [true, true, true, false, false, false]);
check('connector names', ['card1-HDMI-A-2', 'card0-DP-1', 'card0-eDP-1', 'card2-DVI-D-1'].map(E.mutterConnector),
    ['HDMI-2', 'DP-1', 'eDP-1', 'DVI-D-1']);

const A = E.RANGE.AUTO;
const tv = {builtin: false, rgbRange: A, width: 1920, height: 1080, edid: samsung};
check('Samsung at 1080p, automatic, never asked: ask', E.decide(tv), 'ask');
check('QS TV: full without asking', E.decide({...tv, edid: E.parseEdid(withQs)}), 'full');
check('answered "all three": full', E.decide({...tv, remembered: 'full'}), 'full');
check('answered "missing" or "not for this TV": skip', E.decide({...tv, remembered: 'auto'}), 'skip');
check('range set by hand (full or limited): skip', [E.RANGE.FULL, E.RANGE.LIMITED].map(r => E.decide({...tv, rgbRange: r})),
    ['skip', 'skip']);
check('driver without colour-range support: skip', E.decide({...tv, rgbRange: E.RANGE.UNKNOWN}), 'skip');
check('built-in screen: skip', E.decide({...tv, builtin: true}), 'skip');
check('monitor resolution (1440p): skip', E.decide({...tv, width: 2560, height: 1440}), 'skip');
check('no EDID or no CTA extension: skip', [E.decide({...tv, edid: null}), E.decide({...tv, edid: E.parseEdid(panel)})],
    ['skip', 'skip']);

if (failed)
    print(`${failed} FAILED`);
system.exit(failed ? 1 : 0);
