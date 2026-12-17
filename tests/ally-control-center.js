// Tests for Ally Control Center's pure module (model.js, spec 021).
//   gjs -m tests/ally-control-center.js [DIR]   DIR holds model.js; default: the source tree
// Prints PASS/FAIL lines and exits 1 on any failure.
import system from 'system';

const here = import.meta.url.replace(/\/[^/]*$/, '');
const dir = system.programArgs[0] ??
    `${here.replace('file://', '')}/../packages/handheld/usr/lib/beslintu/handheld/ally-control-center`;
const M = await import(`file://${dir}/model.js`);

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

const CURVE = [[30, 10], [45, 15], [55, 25], [62, 35], [68, 45], [74, 60], [80, 80], [85, 100]];
const HELPER_STATUS = JSON.stringify({
    available: true, manual: false, power_source: 'plugged',
    limit: {battery: 15, plugged: 25, min: 7, max: 30, current: 25},
    fan_curve: CURVE, fan_curve_default: CURVE, fan_curve_available: true, fan: 'firmware', boost: true,
    gpu_memory: {current: '3', choices: ['0', '1', '2', '3', '4', '5', '6', '7', '8'], pending: null},
});

// The status file.
const s = M.parseStatus(HELPER_STATUS);
check('status: the helper\'s file', s, {
    available: true, manual: false, source: 'plugged',
    limit: {battery: 15, plugged: 25, min: 7, max: 30},
    curve: CURVE, curveDefault: CURVE, curveAvailable: true, boost: true,
    gpu: {current: '3', choices: ['0', '1', '2', '3', '4', '5', '6', '7', '8'], pending: null},
    profiles: [], profile: null,
});
// Spec 027: saved profiles.
const withProfiles = M.parseStatus(JSON.stringify({...JSON.parse(HELPER_STATUS), profiles: ['Couch', 'Max FPS', 4], profile: 'Max FPS'}));
check('status: the profiles and the chosen one', [withProfiles.profiles, withProfiles.profile], [['Couch', 'Max FPS'], 'Max FPS']);
check('status: a chosen profile that isn\'t listed is none',
    M.parseStatus(JSON.stringify({...JSON.parse(HELPER_STATUS), profiles: ['A'], profile: 'B'})).profile, null);
check('profile names: 1-32 characters, no control characters',
    ['Couch', '', ' ', 'x'.repeat(33), 'a\tb', 'Max FPS 2'].map(n => M.goodProfileName(n)), [true, false, false, false, false, true]);
check('profile names: a name in use is refused', M.goodProfileName('Couch', ['Couch']), false);
check('command: save a profile', M.helperCommand(['profile', 'save', 'Max FPS'], null),
    ['pkexec', '/usr/lib/beslintu/handheld/handheld', 'profile', 'save', 'Max FPS']);
check('status: no file means nothing to control', M.parseStatus(null).available, false);
check('status: not JSON', M.parseStatus('{x').available, false);
check('status: no driver', M.parseStatus('{"available": false}').available, false);
const odd = M.parseStatus('{"available": true, "limit": {"battery": 15, "plugged": 25, "min": null, "max": null}, "fan_curve": "x", "boost": null}');
check('status: no range from the driver: a safe default range', [odd.limit.min, odd.limit.max], [7, 30]);
check('status: a broken curve: none to edit', [odd.curve, odd.curveAvailable], [null, false]);
check('status: boost unknown', odd.boost, null);
check('status: GPU memory missing', odd.gpu, {current: null, choices: [], pending: null});

// GPU memory names.
check('GPU memory: 0 is Auto', M.gpuLabel('0'), 'Auto');
check('GPU memory: others are gigabytes', M.gpuLabel('4'), '4 GB');
check('GPU memory: an unknown value as it is', M.gpuLabel('x'), 'x');

// Dragging a point of the fan curve.
check('curve: one point higher pushes the later ones up',
    M.dragCurve(CURVE, 2, 50), [[30, 10], [45, 15], [55, 50], [62, 50], [68, 50], [74, 60], [80, 80], [85, 100]]);
check('curve: one point lower pulls the earlier ones down',
    M.dragCurve(CURVE, 5, 12), [[30, 10], [45, 12], [55, 12], [62, 12], [68, 12], [74, 12], [80, 80], [85, 100]]);
check('curve: the last point stays at full speed', M.dragCurve(CURVE, 7, 40)[7], [85, 100]);
check('curve: speeds stay within 0-100 %', [M.dragCurve(CURVE, 0, -20)[0][1], M.dragCurve(CURVE, 1, 180)[1][1]], [0, 100]);
check('curve: the original is left alone', CURVE[2], [55, 25]);
// Which point a touch on the graph takes: the nearest temperature column,
// anywhere up or down; never the last (always full speed).
check('curve: a touch takes the point of the nearest temperature', M.pointAt(CURVE, 57), 2);
check('curve: halfway between two points, the nearer one', [M.pointAt(CURVE, 66), M.pointAt(CURVE, 64)], [4, 3]);
check('curve: left of the first point, the first', M.pointAt(CURVE, 20), 0);
check('curve: right of the last point, the one before it', M.pointAt(CURVE, 90), 6);
check('curve: no curve, no point', M.pointAt(null, 50), null);
check('curve: the helper\'s argument', M.curveArg(CURVE), '30:10,45:15,55:25,62:35,68:45,74:60,80:80,85:100');

// Commands.
check('command: through pkexec by default', M.helperCommand(['limit', 'battery', '18'], null),
    ['pkexec', '/usr/lib/beslintu/handheld/handheld', 'limit', 'battery', '18']);
check('command: test helper', M.helperCommand(['boost', 'off'], '/tmp/fake x'), ['/tmp/fake', 'x', 'boost', 'off']);
check('command: a limit in whole watts', M.limitArgs('plugged', 22.6), ['limit', 'plugged', '23']);
check('command: Manual', [M.manualArgs(true), M.manualArgs(false)], [['manual', 'on'], ['manual', 'off']]);

// --toggle: open, or close when in front.
check('toggle: not open: open', M.toggleAction(false, false), 'open');
check('toggle: open behind a game: bring it in front', M.toggleAction(true, false), 'open');
check('toggle: in front: close', M.toggleAction(true, true), 'close');

// What the page shows, in one line (the headless test reads it).
check('summary', M.summary(s), 'manual=off battery=15 plugged=25 range=7-30 boost=on gpu=3 GB pending=none curve=8 points profiles=0 profile=none');

// Controller page (spec 024): the modes in order, an unknown value as Automatic.
check('controller: modes in order', M.CONTROLLER_MODES.map(m => m[0]), ['auto', 'desktop', 'game']);
check('controller: index of each', ['auto', 'desktop', 'game'].map(M.controllerIndex), [0, 1, 2]);
check('controller: unknown shows as Automatic', M.controllerIndex('odd'), 0);
check('controller: the desktop table has every control',
    M.DESKTOP_MAP.map(r => r[0]), ['Right stick', 'D-pad or left stick', 'A', 'Right trigger',
        'B or left trigger', 'X', 'Y', 'View', 'Menu', 'Bumpers']);

print(failed ? `${failed} FAILED` : 'ALL PASSED');
system.exit(failed ? 1 : 0);
