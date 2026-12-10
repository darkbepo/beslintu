// Tests for the Fans menu's pure module (fans.js).
//   gjs -m tests/fans-menu.js [DIR]   DIR holds fans.js; default: the source tree
// Prints PASS/FAIL lines and exits 1 on any failure.
import system from 'system';

const here = import.meta.url.replace(/\/[^/]*$/, '');
const dir = system.programArgs[0] ??
    `${here.replace('file://', '')}/../packages/hardware/usr/share/gnome-shell/extensions/fans@beslintu.github.io`;
const F = await import(`file://${dir}/fans.js`);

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

const NOT_READY = {ready: false, mode: null, fans: 0, needsDriver: false, driverInstalled: false};

// The status file.
check('status: the helper\'s file',
    F.parseStatus('{"ready": true, "mode": "quiet", "fans": 3, "needs_driver": true, "driver_installed": false}\n'),
    {ready: true, mode: 'quiet', fans: 3, needsDriver: true, driverInstalled: false});
check('status: balanced, driver installed',
    F.parseStatus('{"ready": true, "mode": "balanced", "fans": 1, "needs_driver": true, "driver_installed": true}'),
    {ready: true, mode: 'balanced', fans: 1, needsDriver: true, driverInstalled: true});
check('status: fans missing, negative, fractional or not a number count as none',
    ['{"ready": true}', '{"ready": true, "fans": -1}', '{"ready": true, "fans": 1.5}', '{"ready": true, "fans": "2"}']
        .map(j => F.parseStatus(j).fans), [0, 0, 0, 0]);
check('status: mode null', F.parseStatus('{"ready": true, "mode": null}').mode, null);
check('status: unknown mode is no mode', F.parseStatus('{"ready": true, "mode": "turbo"}').mode, null);
check('status: mode not a string', F.parseStatus('{"ready": true, "mode": 2}').mode, null);
check('status: missing file is not ready', F.parseStatus(null), NOT_READY);
check('status: empty file is not ready', F.parseStatus(''), NOT_READY);
check('status: broken JSON is not ready', F.parseStatus('{"ready": tr'), NOT_READY);
check('status: not an object is not ready', [F.parseStatus('[true]'), F.parseStatus('true'), F.parseStatus('null')],
    [NOT_READY, NOT_READY, NOT_READY]);
check('status: ready must be true, not truthy', F.parseStatus('{"ready": "yes", "mode": "quiet"}').ready, false);
check('status: not ready keeps no mode', F.parseStatus('{"ready": false, "mode": "quiet"}'), NOT_READY);
check('status: flags must be true, not truthy',
    F.parseStatus('{"ready": true, "mode": "quiet", "fans": 2, "needs_driver": 1, "driver_installed": "no"}'),
    {ready: true, mode: 'quiet', fans: 2, needsDriver: false, driverInstalled: false});

// The menu.
const st = s => F.parseStatus(JSON.stringify({fans: 2, ...s}));
const m = F.menuModel(st({ready: true, mode: 'quiet', needs_driver: true, driver_installed: false}));
check('menu: shown when ready', m.visible, true);
check('menu: title Fans, subtitle the mode', [m.title, m.subtitle], ['Fans', 'Quiet']);
check('menu: three modes in order, the active one marked', m.items,
    [{mode: 'quiet', label: 'Quiet', active: true},
     {mode: 'balanced', label: 'Balanced', active: false},
     {mode: 'performance', label: 'Performance', active: false}]);
check('menu: toggle on while a mode is active', m.checked, true);
check('menu: case fans item when a driver is needed and missing', m.caseFans, true);
check('menu: case fans label', F.CASE_FANS_LABEL, 'Control case fans too…');
const p = F.menuModel(st({ready: true, mode: 'performance', needs_driver: true, driver_installed: true}));
check('menu: performance active', [p.subtitle, p.items.filter(i => i.active).map(i => i.mode)],
    ['Performance', ['performance']]);
check('menu: no case fans item once the driver is installed', p.caseFans, false);
check('menu: no case fans item when no driver is needed',
    F.menuModel(st({ready: true, mode: 'balanced', needs_driver: false, driver_installed: false})).caseFans, false);
const n = F.menuModel(st({ready: true, mode: null}));
check('menu: no mode yet: nothing marked, toggle off, subtitle says so',
    [n.visible, n.checked, n.items.some(i => i.active), n.subtitle], [true, false, false, 'Not set']);
// No fan Beslintu can drive: the BIOS keeps control.
const z = F.menuModel(st({ready: true, mode: 'quiet', fans: 0, needs_driver: true, driver_installed: false}));
check('menu: no fans: no modes, BIOS control, only the case fans item',
    [z.visible, z.items, z.subtitle, z.caseFans, z.checked], [true, [], 'BIOS control', true, false]);
check('menu: no fans and no driver to offer: hidden', [
    F.menuModel(st({ready: true, mode: 'quiet', fans: 0, needs_driver: false})).visible,
    F.menuModel(st({ready: true, mode: 'quiet', fans: 0, needs_driver: true, driver_installed: true})).visible,
], [false, false]);
check('menu: fans missing counts as none',
    F.menuModel(F.parseStatus('{"ready": true, "mode": "quiet", "needs_driver": true}')).items, []);
const h = F.menuModel(F.parseStatus(null));
check('menu: hidden when not ready', [h.visible, h.caseFans], [false, false]);
check('menu: hidden when ready is false',
    F.menuModel(st({ready: false, mode: 'quiet', needs_driver: true, driver_installed: false})).visible, false);

// Commands.
check('switch: pkexec the helper', F.switchCommand('balanced'),
    ['pkexec', '/usr/lib/beslintu/hardware/fans', 'set', 'balanced']);
check('switch: a test prefix replaces pkexec and the helper', F.switchCommand('quiet', '/tmp/fake-fans'),
    ['/tmp/fake-fans', 'set', 'quiet']);
check('switch: prefix with arguments', F.switchCommand('performance', 'sh /tmp/x y'),
    ['sh', '/tmp/x', 'y', 'set', 'performance']);
check('switch: empty prefix means the default', F.switchCommand('quiet', ''),
    ['pkexec', '/usr/lib/beslintu/hardware/fans', 'set', 'quiet']);
check('switch: no command for an unknown mode', [F.switchCommand('turbo'), F.switchCommand('quiet; rm -rf /')],
    [null, null]);
check('case fans: the setup flow, no arguments', F.caseFansCommand(), ['/usr/lib/beslintu/hardware/case-fans']);
check('case fans: a test override', F.caseFansCommand('/tmp/fake-case'), ['/tmp/fake-case']);
check('status path: default and override', [F.statusPath(), F.statusPath('/tmp/s.json'), F.statusPath('')],
    ['/run/beslintu-fans/status.json', '/tmp/s.json', '/run/beslintu-fans/status.json']);

if (failed)
    print(`${failed} FAILED`);
system.exit(failed ? 1 : 0);
