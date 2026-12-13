// Tests for the living wallpaper's pure module (motion.js, spec 020).
//   gjs -m tests/living-wallpaper.js [DIR]   DIR holds motion.js; default: the source tree
// Prints PASS/FAIL lines and exits 1 on any failure.
import system from 'system';

const here = import.meta.url.replace(/\/[^/]*$/, '');
const dir = system.programArgs[0] ??
    `${here.replace('file://', '')}/../packages/look/usr/share/gnome-shell/extensions/living-wallpaper@beslintu.github.io`;
const M = await import(`file://${dir}/motion.js`);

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
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

const ECL = 'file:///usr/share/backgrounds/beslintu/beslintu-eclipse.jpg';
const LOCK = 'file:///usr/share/backgrounds/beslintu/beslintu-eclipse-lock.jpg';
const OTHER = 'file:///home/me/Pictures/cat.png';

// which wallpaper counts
check('eclipse desktop file counts', M.isEclipse(ECL), true);
check('eclipse lock file counts', M.isEclipse(LOCK), true);
check('a plain path counts too', M.isEclipse('/usr/share/backgrounds/beslintu/beslintu-eclipse.jpg'), true);
check('another wallpaper does not', M.isEclipse(OTHER), false);
check('a copy elsewhere does not', M.isEclipse('file:///home/me/beslintu-eclipse.jpg'), false);
check('empty does not', M.isEclipse(''), false);
check('missing does not', M.isEclipse(undefined), false);

// which setting is in effect
check('light style uses picture-uri', M.wallpaperInEffect({colorScheme: 'default', uri: ECL, uriDark: OTHER}), ECL);
check('dark style uses picture-uri-dark', M.wallpaperInEffect({colorScheme: 'prefer-dark', uri: OTHER, uriDark: ECL}), ECL);
check('dark style without a dark one uses picture-uri', M.wallpaperInEffect({colorScheme: 'prefer-dark', uri: ECL, uriDark: ''}), ECL);

// mode
check('eclipse, zoom: runs', M.mode({wallpaper: ECL, options: 'zoom'}), 'full');
check('turned off: stops', M.mode({enabled: false, wallpaper: ECL, options: 'zoom'}), 'stopped');
check('other wallpaper: stops', M.mode({wallpaper: OTHER, options: 'zoom'}), 'stopped');
check('eclipse but centred: stops', M.mode({wallpaper: ECL, options: 'centered'}), 'stopped');
check('eclipse but spanned: stops', M.mode({wallpaper: ECL, options: 'spanned'}), 'stopped');

// cover: like GNOME's zoom, on several screen shapes
const IMG = [6880, 2880];
for (const [w, h] of [[1920, 1080], [1920, 1200], [3440, 1440], [2880, 1920], [1280, 800], [1080, 1920]]) {
    const c = M.cover({x: 0, y: 0, width: w, height: h}, IMG);
    const covers = c.x <= 1e-9 && c.y <= 1e-9 && c.x + IMG[0] * c.scale >= w - 1e-6 && c.y + IMG[1] * c.scale >= h - 1e-6;
    const tight = near(c.x, 0) || near(c.y, 0);
    const centred = near(c.x, (w - IMG[0] * c.scale) / 2) && near(c.y, (h - IMG[1] * c.scale) / 2);
    check(`cover ${w}x${h}: fills the screen, centred, no bigger than needed`, covers && tight && centred, true);
}
const second = M.cover({x: 1920, y: 0, width: 1920, height: 1080}, IMG);
check('cover on a second screen is offset by the screen', near(second.x - 1920, M.cover({x: 0, y: 0, width: 1920, height: 1080}, IMG).x), true);

// coronaBox: centred on the disc
const info = {image: IMG, disc: [3439.5, 863.5, 297.5], size: 1302};
for (const s of [{x: 0, y: 0, width: 1920, height: 1080}, {x: 1920, y: 0, width: 2560, height: 1600}, {x: 0, y: 0, width: 3440, height: 1440}]) {
    const c = M.cover(s, IMG), b = M.coronaBox(s, info);
    const cx = c.x - s.x + info.disc[0] * c.scale, cy = c.y - s.y + info.disc[1] * c.scale;
    check(`corona box on ${s.width}x${s.height} centred on the disc, scaled`, near(b.x + b.size / 2, cx) && near(b.y + b.size / 2, cy) && near(b.size, 1302 * c.scale), true);
}

// corona: two copies turning opposite ways, breathing
const c0 = M.corona(0), c60 = M.corona(60000);
check('two copies', c0.length, 2);
check('at the start, unturned and invisible: the still picture', c0.map(c => [c.angle, c.opacity]), [[0, 0], [0, 0]]);
check('fading in after 1.5 s', M.corona(1500).every(c => c.opacity > 0) && M.corona(1500)[0].opacity < M.corona(3000)[0].opacity, true);
check('after a minute: 60° one way, 36° the other', c60.map(c => Math.round(c.angle)), [60, 324]);
check('angles stay within 0..360 after a long time', M.corona(3.6e9).every(c => c.angle >= 0 && c.angle < 360), true);
let lo = 255, hi = 0;
for (let t = 7000; t < 14000; t += 50) {
    const o = M.corona(t)[0].opacity;
    lo = Math.min(lo, o); hi = Math.max(hi, o);
}
check('first copy breathes between about 70 and 145', [Math.abs(lo - 70) <= 2, Math.abs(hi - 145) <= 2], [true, true]);
check('second copy is fainter', M.corona(1234).every((c, i, a) => i === 0 || c.opacity < a[0].opacity), true);
check('breath repeats every 7 s', M.corona(8750)[0].opacity === M.corona(15750)[0].opacity, true);
check('frame rate is 10', M.FPS, 10);

if (failed) {
    print(`${failed} failed`);
    system.exit(1);
}
