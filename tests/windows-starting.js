// Tests for the Windows-programs loading indicator's pure module (spec 028).
//   gjs -m tests/windows-starting.js [DIR]   DIR holds starting.js; default: the source tree
import system from 'system';

const here = import.meta.url.replace(/\/[^/]*$/, '');
const dir = system.programArgs[0] ??
    `${here.replace('file://', '')}/../packages/games/usr/share/gnome-shell/extensions/windows-starting@beslintu.github.io`;
const S = await import(`file://${dir}/starting.js`);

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

const a = S.parse('{"pid": 12, "name": "Setup.exe", "classes": ["Setup.exe", "explorer.exe"], "started": 100}');
check('a file run-windows writes', a, {pid: 12, name: 'Setup.exe', classes: ['setup.exe', 'explorer.exe'], started: 100});
check('broken or partial files are ignored', [S.parse('{'), S.parse('{"pid": 1}'), S.parse('{"pid": "x", "name": "a", "classes": []}')], [null, null, null]);
check('a window of its class ends the wait, case aside', [S.matches(a, 'SETUP.EXE'), S.matches(a, 'steam'), S.matches(a, null)], [true, false, false]);
const b = {pid: 13, name: 'Game.exe', classes: ['game.exe'], started: 100};
check('waiting: seen ones and ones older than 10 minutes drop out',
    [S.waiting([a, b], new Set([12]), 200).map(e => e.pid), S.waiting([a, b], new Set(), 100 + S.MAX_S).length], [[13], 0]);
check('labels', [S.label([]), S.label([a]), S.label([a, b])], [null, 'Starting Setup.exe…', 'Starting Setup.exe and 1 more…']);

print(failed ? `${failed} FAILED` : 'ALL PASSED');
system.exit(failed ? 1 : 0);
