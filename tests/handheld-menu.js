// Tests for the handheld menu's pure module (menu.js, spec 021).
//   gjs -m tests/handheld-menu.js [DIR]   DIR holds menu.js; default: the source tree
// Prints PASS/FAIL lines and exits 1 on any failure.
import system from 'system';

const here = import.meta.url.replace(/\/[^/]*$/, '');
const dir = system.programArgs[0] ??
    `${here.replace('file://', '')}/../packages/handheld/usr/share/gnome-shell/extensions/handheld@beslintu.github.io`;
const M = await import(`file://${dir}/menu.js`);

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

const OFF = {available: false, manual: false};
check('status: the helper\'s file, Manual on',
    M.parseStatus('{"available": true, "manual": true, "power_source": "plugged"}\n'), {available: true, manual: true});
check('status: Manual off', M.parseStatus('{"available": true, "manual": false}'), {available: true, manual: false});
check('status: no file', M.parseStatus(null), OFF);
check('status: not JSON', M.parseStatus('{oops'), OFF);
check('status: not an object', M.parseStatus('[1]'), OFF);
check('status: driver missing means no Manual even if the state says so',
    M.parseStatus('{"available": false, "manual": true}'), OFF);

// What the Power Mode toggle shows on top of GNOME's own state.
check('view: Manual on, performance profile',
    M.view({available: true, manual: true}, 'performance'),
    {shown: true, manual: true, subtitle: 'Manual', iconName: 'speedometer-symbolic', leave: false});
check('view: Manual on but another mode was chosen elsewhere: leave Manual',
    M.view({available: true, manual: true}, 'balanced'),
    {shown: true, manual: false, subtitle: null, iconName: null, leave: true});
check('view: Manual off: GNOME as it is',
    M.view({available: true, manual: false}, 'power-saver'),
    {shown: true, manual: false, subtitle: null, iconName: null, leave: false});
check('view: no driver: nothing added',
    M.view(OFF, 'balanced'), {shown: false, manual: false, subtitle: null, iconName: null, leave: false});
check('view: profile not known yet: keep Manual',
    M.view({available: true, manual: true}, null),
    {shown: true, manual: true, subtitle: 'Manual', iconName: 'speedometer-symbolic', leave: false});

// Commands.
check('command: Manual on', M.manualCommand(true, null), ['pkexec', '/usr/lib/beslintu/handheld/handheld', 'manual', 'on']);
check('command: Manual off', M.manualCommand(false, ''), ['pkexec', '/usr/lib/beslintu/handheld/handheld', 'manual', 'off']);
check('command: test helper', M.manualCommand(true, ' /tmp/fake  x '), ['/tmp/fake', 'x', 'manual', 'on']);
check('app: Ally Control Center by default', M.appCommand(null), ['ally-control-center']);
check('app: test override', M.appCommand('/tmp/app --x'), ['/tmp/app', '--x']);
check('status path', [M.statusPath(null), M.statusPath('/tmp/s.json')], ['/run/beslintu-handheld/status.json', '/tmp/s.json']);

print(failed ? `${failed} FAILED` : 'ALL PASSED');
system.exit(failed ? 1 : 0);
