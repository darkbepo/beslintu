// Tests for the living wallpaper's pure module (motion.js, spec 020).
//   gjs -m tests/living-wallpaper.js [DIR]   DIR holds motion.js; default: the source tree
// Prints PASS/FAIL lines and exits 1 on any failure.
import system from 'system';
import GLib from 'gi://GLib';
import GdkPixbuf from 'gi://GdkPixbuf';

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

// nobody can see it: stopped; battery: slow; power saver: stopped (spec 020, ticket 02)
const ON = {wallpaper: ECL, options: 'zoom'};
check('layer shows on the eclipse', M.shows(ON), true);
check('no layer when off or on another wallpaper', [M.shows({...ON, enabled: false}), M.shows({...ON, wallpaper: OTHER})], [false, false]);
check('a covered screen stops', M.mode({...ON, covered: true}), 'stopped');
check('the overview runs', M.mode({...ON, overview: true}), 'full');
check('the overview or a workspace switch runs a covered screen too', M.mode({...ON, overview: true, covered: true}), 'full');
check('the overview on the lock screen stops', M.mode({...ON, overview: true, locked: true}), 'stopped');
check('the screen shield / lock screen stops', M.mode({...ON, locked: true}), 'stopped');
check('a blanked screen stops', M.mode({...ON, blanked: true}), 'stopped');
check('on battery: slow', M.mode({...ON, onBattery: true}), 'slow');
check('power saver stops, on AC too', [M.mode({...ON, profile: 'power-saver'}), M.mode({...ON, onBattery: true, profile: 'power-saver'})], ['stopped', 'stopped']);
check('balanced and performance run', [M.mode({...ON, profile: 'balanced'}), M.mode({...ON, profile: 'performance'})], ['full', 'full']);
check('no power service (null) runs', M.mode({...ON, onBattery: null, profile: null}), 'full');
check('off beats battery', M.mode({...ON, enabled: false, onBattery: true}), 'stopped');
check('maximized on one of two screens stops only that one', M.screenModes(ON, [true, false]), ['stopped', 'full']);
check('the overview runs both screens, covered or not', M.screenModes({...ON, overview: true}, [true, false]), ['full', 'full']);
// the overview's background is the picture zoomed into its own box: the copy
// keeps its shape (a 1280x800 screen, a 1920x1080 picture, a wide 1227x578 box)
{
    const scr = {x: 0, y: 0, width: 1280, height: 800}, img = [1920, 1080];
    check('copy in the same box is the layer itself', M.coverCopy(scr, img, 1280, 800), {x: 0, y: 0, width: 1280, height: 800});
    const c = M.coverCopy(scr, img, 1227, 578);
    // (it may not reach the box's sides: there GNOME's own picture shows)
    check('copy in a wider box: evenly scaled, centred', [near(c.width / c.height, 1.6), near(c.x + c.width / 2, 613.5), near(c.y + c.height / 2, 289)],
        [true, true, true]);
    check('picture at the same scale as GNOME zooms it', near(c.width / 1280 * Math.max(1280 / 1920, 800 / 1080), Math.max(1227 / 1920, 578 / 1080)), true);
}
check('battery slows both screens', M.screenModes({...ON, onBattery: true}, [false, true]), ['slow', 'stopped']);
check('timer rate: 20 on power, 12 on battery, the faster screen wins', [M.rate(['full', 'stopped']), M.rate(['slow', 'slow']), M.rate(['slow', 'full'])], [20, 12, 20]);
check('no timer when every screen is stopped (or none)', [M.rate(['stopped', 'stopped']), M.rate([])], [0, 0]);
check('events at half the rate on battery, none when stopped', [M.eventRate('full'), M.eventRate('slow'), M.eventRate('stopped')], [1, 0.5, 0]);
const win = o => ({monitor: 0, normal: true, onActiveWorkspace: true, minimized: false, maximized: false, fullscreen: false, ...o});
check('an empty desktop is not covered', M.coveredScreens(2, []), [false, false]);
check('a maximized window covers its screen only', M.coveredScreens(2, [win({monitor: 1, maximized: true})]), [false, true]);
check('a full-screen window covers its screen', M.coveredScreens(2, [win({fullscreen: true})]), [true, false]);
check('a normal-size window does not', M.coveredScreens(1, [win({})]), [false]);
check('minimized, other workspace or not normal (DING, docks) do not',
    M.coveredScreens(1, [win({maximized: true, minimized: true}), win({maximized: true, onActiveWorkspace: false}), win({fullscreen: true, normal: false})]), [false]);
check('a window on no screen (-1) is ignored', M.coveredScreens(1, [win({monitor: -1, maximized: true})]), [false]);
check('the clock moves by the frame time', M.advance(1000, 100), 1100);
check('after a pause it carries on, no jump', M.advance(1000, 60000), 1000 + M.MAX_STEP);
check('the clock never runs back', M.advance(1000, -5), 1000);

// the stars twinkle in place (ticket 03)
const ST = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(`${dir}/stars.json`)[1]));
const SI = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(`${dir}/corona.json`)[1]));
check('a few hundred stars, each with place, glare, rhythm', [ST.stars.length >= 100 && ST.stars.length <= 400, ST.stars.every(s => s.length === 5)], [true, true]);
const [dcx, dcy, ddr] = SI.disc;
check('no star over the black disc', ST.stars.every(([x, y]) => Math.hypot(x - dcx, y - dcy) > ddr + ST.cell), true);
const ridgeAt = x => ST.ridge.y[Math.min(ST.ridge.y.length - 1, Math.floor(x / ST.ridge.step))];
check('every star above the hills', ST.stars.every(([x, y]) => y < ridgeAt(x)), true);
check('the hills are where they are (about 55-75 % down)', ST.ridge.y.every(y => y > 0.5 * SI.image[1] && y < 0.8 * SI.image[1]), true);
check('every star is inside the picture', ST.stars.every(([x, y]) => x >= 0 && y >= 0 && x < SI.image[0] && y < SI.image[1]), true);
const star = [1000, 500, 1, 1.3, 0.4];

// the stars drift round the sun, setting and rising behind the hills (ticket 09)
const arcs = ST.stars.map(st => M.starArc(st, SI.disc, ST.ridge, SI.image, ST.cell));
const at = t => ST.stars.map((_, i) => M.starAt(arcs[i], SI.disc, ST.ridge, t, SI.image));
const a0 = at(0);
check('at t=0 every star is at its own place', a0.every((p, i) => Math.hypot(p.x - ST.stars[i][0], p.y - ST.stars[i][1]) < 0.01), true);
// fully shown, but for a few within 60 px of the end of a part of their way
// (at the picture's top edge or by the hills): dimmed a little, never gone
const dim = a0.filter(p => p.fade < 1);
check(`at t=0 nearly every star fully shown (${dim.length} dimmed, least ${Math.min(...a0.map(p => p.fade)).toFixed(2)})`, dim.length <= 15 && dim.every(p => p.fade >= 0.5), true);
check('stars turn clockwise: right of the sun they sink, left of it they rise',
    ST.stars.map((st, i) => [st, M.starAt(arcs[i], SI.disc, ST.ridge, 20000, SI.image)]).filter(([st, p]) => p.fade > 0 && Math.abs(st[1] - dcy) < 200)
        .every(([st, p]) => (st[0] > dcx) === (p.y > st[1])), true);
// every star at the same speed: on screen 0.8-3.4 px/s (seen without looking for it, never a rush)
const speeds = [];
for (const [w, h] of [[2560, 1440], [2560, 1600], [3440, 1440], [2256, 1504], [1920, 1080], [1280, 800]])
    for (const sc of [1, 1.25, 1.5, 2])
        speeds.push(M.STAR_SPEED * M.cover({x: 0, y: 0, width: w / sc, height: h / sc}, SI.image).scale);
const fastest = Math.max(...speeds);
const moved10 = Math.hypot(at(10000)[5].x - a0[5].x, at(10000)[5].y - a0[5].y);
check(`a star moves STAR_SPEED px in a second (${(moved10 / 10).toFixed(2)})`, Math.abs(moved10 / 10 - M.STAR_SPEED) < 0.05, true);
check(`stars drift 0.8-4 px a second on 24 screens (${Math.min(...speeds).toFixed(2)}-${fastest.toFixed(2)})`, Math.min(...speeds) >= 0.8 && fastest <= 4, true);
let bad = 0, jumps = 0;
for (let t = 0; t < 12 * 3600000; t += 97000) {
    const p = at(t), q = at(t + 100);
    p.forEach((s, i) => {
        if (s.fade > 0 && (s.y > ridgeAt(s.x) - 12 || Math.hypot(s.x - dcx, s.y - dcy) < ddr + ST.cell))
            bad++;
        // where it passes from one part of its circle to the next it has
        // faded to under 1 % (less than one step of light): not shown
        if (s.fade > 0.02 && q[i].fade > 0.02 && Math.hypot(s.x - q[i].x, s.y - q[i].y) > M.STAR_SPEED / 10 + 0.05)
            jumps++;
        // off the picture a star is off the screen: it may pass from 1 to 0 there
        const onPic = u => u.x >= 0 && u.y >= 0 && u.x < SI.image[0] && u.y < SI.image[1];
        if (onPic(s) && onPic(q[i]) && Math.abs(s.fade - q[i].fade) > M.STAR_SPEED / 10 * 1.75 / 12 + 0.01)
            jumps++;
    });
}
check('over 12 hours no shown star is on the disc or in the hills', bad, 0);
check('over 12 hours no star jumps between frames while shown', jumps, 0);
const spread = p => {
    const shown = p.filter(s => s.fade > 0.5 && s.x >= 0 && s.x < SI.image[0] && s.y >= 0);
    const rs = shown.map(s => Math.hypot(s.x - dcx, s.y - dcy));
    return {n: shown.length, left: shown.filter(s => s.x < dcx).length / shown.length, near: rs.filter(r => r < 1850).length / shown.length};
};
const s0 = spread(a0);
for (const hours of [1, 3, 12]) {
    const sh = spread(at(hours * 3600000));
    check(`after ${hours} h about as many stars, as spread out (${sh.n} vs ${s0.n}, left ${sh.left.toFixed(2)} vs ${s0.left.toFixed(2)}, near ${sh.near.toFixed(2)} vs ${s0.near.toFixed(2)})`,
        [Math.abs(sh.n - s0.n) <= 0.15 * s0.n, Math.abs(sh.left - s0.left) <= 0.12, Math.abs(sh.near - s0.near) <= 0.12], [true, true, true]);
}
check('a star stays at its distance from the sun', at(5000000).every((p, i) => Math.abs(Math.hypot(p.x - dcx, p.y - dcy) - arcs[i].r) < 0.01), true);
check('no twinkle at t=0', M.twinkle(0, star), {bright: 0, dark: 0});
const tw = Array.from({length: 600}, (_, i) => M.twinkle(5000 + i * 100, star));
check('only one of the two pictures shows at a time', tw.every(o => !(o.bright && o.dark)), true);
check('it gets both brighter and fainter', [tw.some(o => o.bright > 40), tw.some(o => o.dark > 40)], [true, true]);
check('never more than 0.45 of its own light', tw.every(o => o.bright <= 115 && o.dark <= 115), true);
check('in the glare it twinkles less, in it not at all', [M.twinkle(9000, [0, 0, 0, 1.3, 0.4]).bright + M.twinkle(9000, [0, 0, 0, 1.3, 0.4]).dark,
    Math.max(...Array.from({length: 600}, (_, i) => { const o = M.twinkle(5000 + i * 100, [0, 0, 0.3, 1.3, 0.4]); return o.bright + o.dark; })) <= 35], [0, true]);
const others = Array.from({length: 50}, (_, i) => M.twinkle(20000, [0, 0, 1, 0.6 + i * 0.03, i]));
check('stars twinkle each in their own rhythm', new Set(others.map(o => o.bright - o.dark)).size > 30, true);
const st16 = {x: 0, y: 0, width: 2560, height: 1600};
const sb = M.starBox(st16, [6880, 2880], [3440, 400], 25);
const cv = M.cover(st16, [6880, 2880]);
check('a star lies over its place in the picture', [Math.abs(sb.x + sb.size / 2 - (cv.x + 3440 * cv.scale)) < 1e-6, Math.abs(sb.size - 25 * cv.scale) < 1e-9], [true, true]);
check('a star the zoom cuts off has no box', M.starBox(st16, [6880, 2880], [20, 400], 25), null);
check('second screen: relative to its corner', M.starBox({x: 2560, y: 0, width: 2560, height: 1600}, [6880, 2880], [3440, 400], 25).x, sb.x);
check('cells: bright above dark, rows of cols', [M.starCells(0, 20, 25), M.starCells(21, 20, 25)], [{bright: [0, 0], dark: [0, 25]}, {bright: [25, 50], dark: [25, 75]}]);

// rare events (ticket 04)
{
    const R = M.seeded(42);
    const draws = {ship: 0, meteor: 0, nova: 0, hole: 0};
    for (let i = 0; i < 90000; i++)
        draws[M.pickEvent(R)]++;
    const near = (n, want) => Math.abs(n / 90000 - want) < 0.01;
    check('weights 3/3/2/1 over many seeded draws', [near(draws.ship, 3 / 9), near(draws.meteor, 3 / 9), near(draws.nova, 2 / 9), near(draws.hole, 1 / 9)], [true, true, true, true]);
    check('only events that exist are picked', new Set(Array.from({length: 500}, () => M.pickEvent(R, ['meteor']))), new Set(['meteor']));
    check('no events exist: none picked', M.pickEvent(R, []), null);
    const waits = Array.from({length: 5000}, () => M.nextWait(R));
    check('waits 12.5-37.5 s, about 25 s on average', [Math.min(...waits) >= 12500, Math.max(...waits) <= 37500,
        Math.abs(waits.reduce((a, b) => a + b) / waits.length - 25000) < 700], [true, true, true]);
    check('the same seed, the same draws', [M.seeded(7)(), M.seeded(7)()], [M.seeded(7)(), M.seeded(7)()]);
    // run the scheduler for a simulated hour at 10 frames a second
    const run = (modes, ms, endAfter = 1000) => {
        let s = M.scheduler(M.seeded(3)), started = [], playing = 0, overlap = false;
        const r = M.seeded(4);
        for (let t = 0; t < ms; t += 100) {
            if (playing && (playing -= 100) <= 0) {
                playing = 0;
                s = M.eventDone(s);
            }
            const out = M.schedulerTick(s, 100, modes, r, ['meteor', 'ship']);
            s = out.s;
            if (out.event) {
                if (playing)
                    overlap = true;
                started.push(out.event);
                playing = endAfter;
            }
        }
        return {started, overlap};
    };
    const hour = run(['full'], 3600000);
    check('about one event every 25 s (about 144 an hour)', hour.started.length >= 125 && hour.started.length <= 160, true);
    check('on battery about one every 50 s', Math.abs(run(['slow'], 3600000).started.length - 72) <= 10, true);
    check('one at a time, even with long events', run(['full'], 3600000, 45000).overlap, false);
    check('half as often on battery', Math.abs(run(['slow'], 3600000).started.length - hour.started.length / 2) <= 8, true);
    check('no events while stopped', run(['stopped', 'stopped'], 3600000).started.length, 0);
    check('events only on a running screen', run(['stopped', 'full'], 3600000).started.every(e => e.screen === 1), true);
    check('30 fps while something moves (on battery too), 20 otherwise',
        [M.rateWith(['full'], 'meteor'), M.rateWith(['slow'], 'ship'), M.rateWith(['full'], 'nova'), M.rateWith(['slow'], null)], [30, 30, 20, 12]);
    check('no frames for an event while stopped', M.rateWith(['stopped'], 'meteor'), 0);
    // placement on many screens: 16:9, 16:10, 21:9 and 3:2 at scales 1-2
    const screens = [];
    for (const [w, h] of [[2560, 1440], [2560, 1600], [3440, 1440], [2256, 1504], [1920, 1080], [1280, 800]])
        for (const sc of [1, 1.25, 1.5, 2])
            screens.push({x: 0, y: 0, width: Math.round(w / sc), height: Math.round(h / sc)});
    const SI2 = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(`${dir}/corona.json`)[1]));
    const ST2 = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(`${dir}/stars.json`)[1]));
    let bad = 0, made = 0, none = 0, away = true;
    const pr = M.seeded(11);
    for (const scr of screens) {
        const sk = M.sky(scr, SI2, ST2.ridge);
        for (let i = 0; i < 100; i++) {
            const p = M.meteorPath(sk, pr);
            if (!p) {
                none++;
                continue;
            }
            made++;
            if (Math.sign(Math.cos(p.angle)) !== Math.sign(p.x - sk.sun.x))
                away = false;
            for (let t = 0; t <= p.dur; t += 20) {
                const m = M.meteor(p, t);
                for (const [x, y] of [[m.hx, m.hy], [m.tx, m.ty]]) {
                    if (x < 0 || y < 0 || x > scr.width || y > scr.height || Math.hypot(x - sk.sun.x, y - sk.sun.y) < sk.sun.r * 1.3 || y > sk.ridgeAt(x))
                        bad++;
                }
            }
        }
    }
    check('shooting stars on 24 screen shapes and scales: never on the sun, below the hills or off screen', bad, 0);
    check('nearly always a place for one', none <= made / 50, true);
    check('they fly away from the sun', away, true);
    const sk1 = M.sky({x: 0, y: 0, width: 1280, height: 800}, SI2, ST2.ridge);
    check('the sun on a 1280x800 screen is where the picture has it', [Math.round(sk1.sun.x), Math.round(sk1.sun.r)], [640, Math.round(297.5 * 800 / 2880 * 1)]);
    check('the hills on that screen are in its lower half', sk1.ridgeAt(640) > 400 && sk1.ridgeAt(640) < 800, true);
    const p0 = {x: 100, y: 100, angle: 0, dist: 200, len: 100, dur: 1000};
    check('the streak starts unseen and ends unseen', [M.meteor(p0, 0).opacity, Math.round(M.meteor(p0, 1000).opacity * 1000), M.meteor(p0, 1000).done], [0, 0, true]);
    check('its head flies the whole distance, slowing down', [Math.round(M.meteor(p0, 1000).hx), M.meteor(p0, 500).hx - 100 > 100], [300, true]);
    check('its tail grows to full length in the first third', [Math.round(M.meteor(p0, 100).tail), Math.round(M.meteor(p0, 400).tail)], [30, 100]);
    // the ship (ticket 05)
    let shipBad = 0, ships = 0, noShip = 0, overSun = 0;
    const sr = M.seeded(12);
    for (const scr of screens) {
        const sk = M.sky(scr, SI2, ST2.ridge);
        for (let i = 0; i < 40; i++) {
            const p = M.shipPath(sk, sr);
            if (!p) {
                noShip++;
                continue;
            }
            ships++;
            if (p.dur < 55000 || p.dur > 80000 || Math.abs(p.x1 - p.x0) < scr.width)
                shipBad++;
            for (let t = 0; t <= p.dur; t += 500) {
                const sh = M.ship(p, t, sk.sun);
                if (sh.x > 0 && sh.x < scr.width && (Math.hypot(sh.x - sk.sun.x, sh.y - sk.sun.y) < sk.sun.r * 1.3 + 20 || sh.y > sk.ridgeAt(sh.x) - 20))
                    overSun++;
            }
        }
    }
    check('ships cross the whole screen in 55-80 s', shipBad, 0);
    check('a ship never passes over the sun or the hills (24 screens)', overSun, 0);
    check('nearly always a way for a ship', noShip <= ships / 20, true);
    const sp = {x0: -40, x1: 1320, y0: 100, y1: 110, dur: 60000, len: 15, heading: Math.atan2(10, 1360)};
    const sun0 = {x: 640, y: 400};
    const vis = Array.from({length: 121}, (_, i) => M.ship(sp, i * 500, sun0).opacity);
    check('the ship fades in and out only at the ends, at most 0.8', [vis[0], Math.max(...vis), vis.slice(10, 110).every(v => v === 0.8), vis[120]], [0, 0.8, true, 0]);
    check('the ship never blinks: its visibility only rises, holds, falls',
        vis.every((v, i) => i === 0 || (i <= 60 ? v >= vis[i - 1] : v <= vis[i - 1])), true);
    const lights = Array.from({length: 121}, (_, i) => M.ship(sp, i * 500, sun0).light);
    check('its lighting is two neighbouring versions, blended', lights.every(([a, b, f]) => b === (a + 1) % M.SHIP_LIGHTS && f >= 0 && f < 1), true);
    const lightAngle = ([a, , f]) => (a + f) * 360 / M.SHIP_LIGHTS;
    check('the light turns from ahead-below through below to behind-below as it passes the sun',
        [Math.round(lightAngle(M.ship(sp, 0, sun0).light)) < 45, Math.abs(lightAngle(M.ship(sp, 30000, sun0).light) - 90) < 10,
            lightAngle(M.ship(sp, 60000, sun0).light) > 135 && lightAngle(M.ship(sp, 60000, sun0).light) < 180], [true, true, true]);
    check('the light changes slowly (under 3° per half second, closest to the sun)', lights.every((l, i) => i === 0 ||
        Math.min(Math.abs(lightAngle(l) - lightAngle(lights[i - 1])), 360 - Math.abs(lightAngle(l) - lightAngle(lights[i - 1]))) < 3), true);
    // the nova (ticket 05)
    const nv = Array.from({length: 261}, (_, i) => M.nova(i * 100));
    const peak = nv.reduce((m, n, i) => n.haloAlpha > nv[m].haloAlpha ? i : m, 0);
    check('the nova starts unseen, peaks at 3.5 s, ends unseen at 26 s', [nv[0].haloAlpha, peak, Math.round(nv[260].haloAlpha * 100), nv[260].done, nv[259].done], [0, 35, 0, true, false]);
    check('it cools from white to pink to red', [nv[20].colours, nv[100].colours, nv[200].colours].map(c => c.indexOf(Math.max(...c))), [0, 1, 2]);
    check('its colour weights always sum to 1', nv.every(n => Math.abs(n.colours.reduce((a, b) => a + b) - 1) < 1e-9), true);
    check('no shell for the first 2 s, then it spreads out and fades', [nv[19].ringAlpha, nv[50].ringAlpha > 0, nv[250].ringScale > nv[50].ringScale, Math.round(nv[260].ringAlpha * 100)], [0, true, true, 0]);
    check('the shell never grows past the nova radius', nv.every(n => n.ringScale <= 1 + 1e-9), true);
    const sk2 = M.sky({x: 0, y: 0, width: 1280, height: 800}, SI2, ST2.ridge);
    const ns = Array.from({length: 200}, () => M.novaStar(sk2, {x: 0, y: 0, width: 1280, height: 800}, SI2, ST2, M.seeded(5)));
    const nsr = M.seeded(6);
    const picks = Array.from({length: 200}, () => M.novaStar(sk2, {x: 0, y: 0, width: 1280, height: 800}, SI2, ST2, nsr));
    check('a nova is one of the picture\'s stars, with room for its shell in open sky',
        picks.every(p => p && M.inSky(sk2, p[0], p[1], M.NOVA_R)), true);
    check('different novae pick different stars', new Set(picks.map(p => p.join())).size > 20, true);
    check('the same random source, the same star', ns.every(p => p.join() === ns[0].join()), true);
    // the black hole (ticket 06)
    const hs = Array.from({length: 501}, (_, i) => M.hole(i * 100));
    check('the black hole starts and ends as empty sky', [hs[0].bend, hs[0].core, hs[0].lit, hs[500].bend, hs[500].core, hs[500].lit, hs[500].done], [0, 0, 0, 0, 0, 0, true]);
    check('space bends first, then the shadow, then the disc lights up',
        [hs[15].bend > 0 && hs[15].core === 0, hs[40].core > 0 && hs[40].lit === 0, hs[80].lit > 0], [true, true, true]);
    check('in the middle it is all there', [hs[250].bend, hs[250].core, hs[250].lit, hs[250].mag], [1, 1, 1, 1.7]);
    check('it goes the other way round: the disc fades before the shadow, space last',
        [hs[485].lit === 0 && hs[485].core > 0, hs[495].core === 0 && hs[495].bend > 0], [true, true]);
    check('it changes slowly, never in a jump', hs.every((h, i) => i === 0 || (Math.abs(h.bend - hs[i - 1].bend) < 0.03 &&
        Math.abs(h.core - hs[i - 1].core) < 0.03 && Math.abs(h.lit - hs[i - 1].lit) < 0.03)), true);
    check('its clumps flow through neighbouring phases', hs.every(h => h.phase[1] === (h.phase[0] + 1) % M.HOLE_PHASES && h.phase[2] >= 0 && h.phase[2] < 1), true);
    const hr = M.seeded(13);
    let holeBad = 0, holes = 0;
    for (const scr of screens) {
        const sk = M.sky(scr, SI2, ST2.ridge);
        for (let i = 0; i < 40; i++) {
            const h = M.holePlan(sk, hr);
            if (!h)
                continue;
            holes++;
            const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => [h.x + a * h.L * 0.7, h.y + b * h.L * 0.7]);
            if (h.R < 10 || h.R > 14 || Math.abs(h.tilt) > 8 * Math.PI / 180 + 1e-9 || !corners.every(([x, y]) => M.inSky(sk, x, y, 0)))
                holeBad++;
        }
    }
    check('black holes: 10-14 px, tilted at most 8°, the whole bent square in open sky (24 screens)', [holeBad, holes > 800], [0, true]);
}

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
check('fading in after 1.5 s (half of the same breath 5 s later)', M.corona(1500).every(c => c.opacity > 0) && Math.abs(M.corona(1500)[0].opacity - M.corona(6500)[0].opacity / 2) <= 1, true);
check('after a minute: 240° one way, 144° the other', c60.map(c => Math.round(c.angle)), [240, 216]);
check('angles stay within 0..360 after a long time', M.corona(3.6e9).every(c => c.angle >= 0 && c.angle < 360), true);
let lo = 255, hi = 0;
for (let t = 5000; t < 10000; t += 50) {
    const o = M.corona(t)[0].opacity;
    lo = Math.min(lo, o); hi = Math.max(hi, o);
}
check(`first copy breathes deeply, from about 80 to fully there (${lo}-${hi})`, [Math.abs(lo - 80) <= 2, hi], [true, 255]);
const sc = [0, 1250, 2500, 3750].map(t => M.corona(t).map(c => +c.scale.toFixed(3)));
check('the corona swells with each breath: first copy 1-1.08, second 1-1.04', sc, [[1.04, 1.02], [1.08, 1.04], [1.04, 1.02], [1, 1]]);
check('second copy is fainter', M.corona(1234).every((c, i, a) => i === 0 || c.opacity < a[0].opacity), true);
check('breath repeats every 5 s', M.corona(8750)[0].opacity === M.corona(13750)[0].opacity, true);
check('frame rate is 20', M.FPS, 20);
check('the stars move 10 times a second at 20 fps, every frame at 12', [M.starsDue(1000, undefined), M.starsDue(1050, 1000), M.starsDue(1100, 1000), M.starsDue(1083, 1000), M.starsDue(500, 1000)], [true, false, true, true, true]);
// the ring round the disc bends (round 3): not at the start, gently after
check('the ring is still at the start, bends by 0.025 disc radii after', [M.rim(0).amp, M.rim(5000).amp], [0, 0.025]);
check('its wave turns slowly (under 1 rad a second)', M.rim(1000).phase - M.rim(0).phase < 1, true);

// the same picture in another file (the owner's own version with a name on it)
check('local path from a file URI', M.localPath('file:///home/me/My%20Pictures/a.png'), '/home/me/My Pictures/a.png');
check('local path from a plain path', M.localPath('/home/me/a.png'), '/home/me/a.png');
check('no local path for other URIs', [M.localPath('resource:///x.png'), M.localPath(''), M.localPath(null)], [null, null, null]);
check('a lookalike runs', M.mode({wallpaper: OTHER, options: 'zoom', lookalike: true}), 'full');
check('a lookalike but turned off stops', M.mode({enabled: false, wallpaper: OTHER, options: 'zoom', lookalike: true}), 'stopped');
check('a lookalike but centred stops', M.mode({wallpaper: OTHER, options: 'centered', lookalike: true}), 'stopped');
check('same size', [M.sameSize([6880, 2880], IMG), M.sameSize([3840, 2160], IMG), M.sameSize(null, IMG)], [true, false, false]);
// grey of a 2x1 box in a 3-pixel RGBA row: white, pure red, pure green
const row = [0, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 255, 0, 255, 0, 255];
check('grey as Pillow computes it', M.greyBox(row, 16, 4, [1, 0, 3, 1]), [255, 76, 149]);
const [okJson, jsonBytes] = GLib.file_get_contents(`${dir}/corona.json`);
const fp = JSON.parse(new TextDecoder().decode(jsonBytes)).fingerprint;
check('fingerprint is a 64x64 grey square', [fp.grey.length, fp.box[2], fp.box[3]], [4096, 64, 64]);
check('the fingerprint matches itself', M.matchesFingerprint(fp.grey, fp), true);
check('slightly off (JPEG noise) still matches', M.matchesFingerprint(fp.grey.map((v, i) => v + (i % 2 ? 2 : -2)), fp), true);
check('a different picture does not', M.matchesFingerprint(fp.grey.map(v => 255 - v), fp), false);
check('the wrong number of pixels does not', M.matchesFingerprint(fp.grey.slice(1), fp), false);
// the real wallpaper, decoded the way the extension does it
const jpg = [`${dir}/../../../backgrounds/beslintu/beslintu-eclipse.jpg`, '/usr/share/backgrounds/beslintu/beslintu-eclipse.jpg']
    .find(p => GLib.file_test(p, GLib.FileTest.EXISTS));
if (jpg) {
    const pb = GdkPixbuf.Pixbuf.new_from_file_at_scale(jpg, fp.scale[0], fp.scale[1], false);
    const px = pb.read_pixel_bytes().toArray(), grab = box => M.greyBox(px, pb.get_rowstride(), pb.get_n_channels(), box);
    check('the real eclipse wallpaper, decoded at 1/20, matches', M.matchesFingerprint(grab(fp.box), fp), true);
    const [x, y, w, h] = fp.box;
    check('the same picture with the sun 6 px (120 px full size) off does not', M.matchesFingerprint(grab([x + 6, y, w, h]), fp), false);
} else {
    check('eclipse wallpaper found for the decode test', jpg, 'a path');
}

// ---- the stars react to the events (ticket 10) ----
{
    const rr = M.seeded(23);
    const shots = [[1920, 1080], [1280, 800], [3440, 1440], [2256 / 1.5, 1504 / 1.5]].map(([w, h]) => ({x: 0, y: 0, width: Math.round(w), height: Math.round(h)}));
    const evs = [];
    for (const scr of shots) {
        const sk = M.sky(scr, SI, ST.ridge);
        for (let i = 0; i < 3; i++) {
            const hp = M.holePlan(sk, rr), mp = M.meteorPath(sk, rr), sp = M.shipPath(sk, rr), np = M.skyPoint(sk, rr, M.NOVA_R + 10);
            if (hp)
                evs.push({sk, ev: {kind: 'hole', ...hp}, ms: M.HOLE_MS, c: [hp.x, hp.y], reach: 3 * hp.L});
            if (mp)
                evs.push({sk, ev: {kind: 'meteor', ...mp}, ms: mp.dur + M.METEOR_AFTER, c: [mp.x, mp.y], reach: mp.dist + 20});
            if (sp)
                evs.push({sk, ev: {kind: 'ship', ...sp, sun: sk.sun}, ms: sp.dur, c: null});
            if (np)
                evs.push({sk, ev: {kind: 'nova', x: np[0], y: np[1]}, ms: M.NOVA_MS, c: np, reach: 420});
        }
    }
    check('reactions: every kind of event made', ['hole', 'meteor', 'ship', 'nova'].every(k => evs.some(e => e.ev.kind === k)), true);
    // stars in the sky round each event, and some near its middle
    const zero = f => !f || (Math.abs(f.dx) < 1e-6 && Math.abs(f.dy) < 1e-6 && f.glow < 1e-6 && f.show > 1 - 1e-6);
    let atEnds = 0, far = 0, jumps = 0, spaceJumps = 0, onSun = 0, inHills = 0, n = 0, worst = [0, 0];
    for (const {sk, ev, ms, c, reach} of evs) {
        const pts = [];
        for (let i = 0; i < 150; i++) {
            const p = c && i < 100 ? [c[0] + (rr() - 0.5) * 2 * reach * 1.1, c[1] + (rr() - 0.5) * 2 * reach * 1.1] : [rr() * sk.w, rr() * sk.h];
            if (M.inSky(sk, p[0], p[1], 0))
                pts.push(p);
        }
        for (const p of pts) {
            n++;
            if (!zero(M.reactionIn(sk, ev, 0, p)) || !zero(M.reactionIn(sk, ev, ms, p)))
                atEnds++;
            let last = null;
            for (let t = 0; t <= ms; t += 100) {
                const f = M.reactionIn(sk, ev, t, p) ?? {dx: 0, dy: 0, glow: 0, show: 1};
                if (c && Math.hypot(p[0] - c[0], p[1] - c[1]) > reach + 1 && !zero(f))
                    far++;
                const x = p[0] + f.dx, y = p[1] + f.dy;
                if (Math.hypot(x - sk.sun.x, y - sk.sun.y) < sk.sun.r)
                    onSun++;
                if (y > sk.ridgeAt(x))
                    inHills++;
                if (last) {
                    const d = Math.hypot(f.dx - last.dx, f.dy - last.dy), g = Math.abs(f.glow - last.glow);
                    worst = [Math.max(worst[0], d), Math.max(worst[1], g)];
                    if (d > 3 || g > 1 || Math.abs(f.show - last.show) > 0.5)
                        jumps++;
                }
                last = f;
                // a star drifting half a px meanwhile changes little too
                if (t % 2000 === 0) {
                    const q = M.reactionIn(sk, ev, t, [p[0] + 0.5, p[1] + 0.3]) ?? {dx: 0, dy: 0, glow: 0, show: 1};
                    if (Math.hypot(q.dx - f.dx, q.dy - f.dy) > 2 || Math.abs(q.glow - f.glow) > 0.3 || Math.abs(q.show - f.show) > 0.3)
                        spaceJumps++;
                }
            }
        }
    }
    print(`      reactions: ${evs.length} events, ${n} stars, largest change per 100 ms ${worst[0].toFixed(2)} px, light ${worst[1].toFixed(2)}`);
    check('reactions: nothing at an event\'s start and end', atEnds, 0);
    check('reactions: nothing far from an event', far, 0);
    check('reactions: never a jump between 100 ms frames', jumps, 0);
    check('reactions: a drifting star changes smoothly', spaceJumps, 0);
    check('reactions: no star moved onto the sun', onSun, 0);
    check('reactions: no star moved into the hills', inHills, 0);
    // what each one does, in its middle
    const sk = M.sky({x: 0, y: 0, width: 1920, height: 1080}, SI, ST.ridge);
    const hp = {kind: 'hole', x: 400, y: 300, R: 12, L: 78, dir: 1, tilt: 0};
    const hm = M.reaction(hp, 25000, [400 + 1.5 * 78, 300]);
    check('a black hole swirls stars off their paths in its middle', Math.hypot(hm.dx, hm.dy) > 10 && hm.glow > 0, true);
    check('... turning them the way of its disc', Math.sign(Math.atan2(300 + hm.dy - 300, 400 + 1.5 * 78 + hm.dx - 400)), 1);
    check('... hides the stars in its shadow', M.reaction(hp, 25000, [400 + 12, 300]).show, 0);
    check('... and lets them go at its end', zero(M.reaction(hp, M.HOLE_MS, [400 + 1.5 * 78, 300])), true);
    const nv = {kind: 'nova', x: 500, y: 300};
    const lit = M.reaction(nv, 2500 + 100 / 70 * 1000, [600, 300]);
    check('a nova\'s light brightens a star 100 px away as it reaches it', lit.glow > 0.5 && lit.dx > 0.5, true);
    check('... not before it gets there', M.reaction(nv, 2700, [600, 300]).glow < 0.05, true);
    const mt = {kind: 'meteor', x: 300, y: 300, angle: 0, dist: 300, len: 100, dur: 1000};
    const passT = 1000 * (1 - Math.sqrt(1 - 150 / 300));
    check('a shooting star makes the stars it passes flare', M.reaction(mt, passT + 50, [450, 305]).glow > 0.8, true);
    check('... fading over about a second', M.reaction(mt, passT + 1000, [450, 305]).glow < 0.25, true);
    check('... not the stars further off', M.reaction(mt, passT + 50, [450, 320]), null);
    const sh = {kind: 'ship', x0: -40, x1: 1960, y0: 200, y1: 200, dur: 60000, len: 15, heading: 0, sun: sk.sun};
    const wk = M.reaction(sh, 30000, [980 - 40, 201]);
    check('a ship\'s wake makes the stars behind it shimmer', wk && wk.glow > 0.1 && Math.hypot(wk.dx, wk.dy) < 1, true);
    check('... not those ahead of it', M.reaction(sh, 30000, [980 + 20, 200]), null);
}

// spec 030: the Wallpaper tile (Off / Normal / Fast) and the cost check
check('tile cycles Off, Normal, Fast, Off', [M.nextMode('off'), M.nextMode('normal'), M.nextMode('fast')], ['normal', 'fast', 'off']);
check('an unknown step goes to Normal', M.nextMode('weird'), 'normal');
check('the user\'s step wins', [M.effectiveMode('fast', true), M.effectiveMode('normal', true), M.effectiveMode('off', false)], ['fast', 'normal', 'off']);
check('no step: Normal, unless too heavy', [M.effectiveMode(null, false), M.effectiveMode(null, null), M.effectiveMode(null, true)], ['normal', 'normal', 'off']);
check('tile shows the step', [M.tile('off', false), M.tile('normal', false), M.tile('fast', false)],
    [{checked: false, subtitle: 'Off'}, {checked: true, subtitle: 'Normal'}, {checked: true, subtitle: 'Fast'}]);
check('tile says when the check turned it off', M.tile('off', true), {checked: false, subtitle: 'Off (too heavy)'});
check('Off: no layer', M.shows({...ON, wallpaperMode: 'off'}), false);
check('Normal and Fast: layer', [M.shows({...ON, wallpaperMode: 'normal'}), M.shows({...ON, wallpaperMode: 'fast'})], [true, true]);
check('Off stops every screen', M.mode({...ON, wallpaperMode: 'off'}), 'stopped');
check('the cost check\'s pause stops', M.mode({...ON, measuring: true}), 'stopped');
check('Normal speeds', M.pace('normal'), {clock: 1, events: 1});
check('Fast: 1.5 x as fast, events twice as often', M.pace('fast'), {clock: 1.5, events: 2});
check('Fast clock moves 1.5 x', M.advance(1000, 100, 1.5), 1150);
check('... still capped after a pause', M.advance(1000, 60000, 1.5), 1000 + 1.5 * M.MAX_STEP);
{
    const s = {wait: 1000, busy: false};
    const n = M.schedulerTick(s, 300, ['full'], () => 0.5, ['meteor'], 1).s.wait;
    const f = M.schedulerTick(s, 300, ['full'], () => 0.5, ['meteor'], 2).s.wait;
    check('Fast: the wait for an event runs down twice as fast', [n, f], [700, 400]);
}
// cost: share of one core, CPU ticks at 100 Hz over `seconds`
check('cost = running minus paused', near(M.cost(450, 270, 15), 0.12), true);
check('NUC (59 % vs 27 %) is too heavy', M.tooHeavy(M.cost(885, 405, 15)), true);
check('at the limit is fine, just above is not', [M.tooHeavy(M.MAX_COST), M.tooHeavy(M.MAX_COST + 0.001)], [false, true]);
check('no time or less when running: not heavy', [M.cost(100, 200, 15), M.tooHeavy(M.cost(100, 200, 15)), M.cost(100, 50, 0)], [0, false, 0]);
check('limit is 15 % of a core', M.MAX_COST, 0.15);

if (failed) {
    print(`${failed} failed`);
    system.exit(1);
}
