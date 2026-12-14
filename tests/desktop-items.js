// Tests for desktop items' pure module (items.js, spec 022).
//   gjs -m tests/desktop-items.js [DIR]   DIR holds items.js; default: the source tree
// Prints PASS/FAIL lines and exits 1 on any failure.
import system from 'system';

const here = import.meta.url.replace(/\/[^/]*$/, '');
const dir = system.programArgs[0] ??
    `${here.replace('file://', '')}/../packages/look/usr/share/gnome-shell/extensions/desktop-items@beslintu.github.io`;
const I = await import(`file://${dir}/items.js`);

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

// Windows: DING's are desktop-type, or carry its own marker.
const DESKTOP = 'desktop', NORMAL = 'normal';
check('a desktop-type window is a desktop item', I.isIconWindow({type: DESKTOP}), true);
check("a window with DING's marker is a desktop item", I.isIconWindow({type: NORMAL, dingMarker: true}), true);
check('an ordinary window is not', I.isIconWindow({type: NORMAL}), false);
check('an ordinary window with marker false is not', I.isIconWindow({type: NORMAL, dingMarker: false}), false);
check('no window is not', I.isIconWindow(null), false);

// Cards: the status card and SSH card, by their style class.
check('the status card is a desktop item', I.isCard(['beslintu-status-card']), true);
check('the SSH card is a desktop item', I.isCard(['foo', 'beslintu-ssh-card']), true);
check('a card added later is one too', I.isCard(['beslintu-weather-card']), true);
check('the clipboard popup is not', I.isCard(['beslintu-clipboard']), false);
check('a card part is not', I.isCard(['bssh-row']), false);
check('no classes is not', I.isCard([]), false);
check('null classes is not', I.isCard(null), false);

// The tile: lit while shown, and what it says.
check('shown: tile lit', I.tile(false), {checked: true, subtitle: 'Shown'});
check('hidden: tile dark', I.tile(true), {checked: false, subtitle: 'Hidden'});

// The background menu's entry shows only while hidden.
check('menu entry while hidden', I.menuEntryVisible(true), true);
check('no menu entry while shown', I.menuEntryVisible(false), false);

// How a desktop item looks: hidden = see-through and clipped to nothing (no
// clicks); shown = as it was, nothing clipped.
check('hidden look', I.look(true), {opacity: 0, clipped: true});
check('shown look', I.look(false), {opacity: 255, clipped: false});

if (failed) {
    print(`${failed} failed`);
    system.exit(1);
}
print('all passed');
