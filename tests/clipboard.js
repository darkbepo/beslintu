// Tests for the clipboard history's pure module (history.js).
//   gjs -m tests/clipboard.js [DIR]   DIR holds history.js; default: the source tree
// Prints PASS/FAIL lines and exits 1 on any failure.
import GLib from 'gi://GLib';
import system from 'system';

const here = import.meta.url.replace(/\/[^/]*$/, '');
const dir = system.programArgs[0] ??
    `${here.replace('file://', '')}/../packages/look/usr/share/gnome-shell/extensions/clipboard@beslintu.github.io`;
const H = await import(`file://${GLib.canonicalize_filename(dir, null)}/history.js`);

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

const texts = h => h.items.map(i => i.kind === 'text' ? i.text : `<${i.kind} ${i.size}>`);
const TEXT = ['text/plain;charset=utf-8', 'UTF8_STRING'];
const KEEPASS = ['x-kde-passwordManagerHint', 'text/plain;charset=utf-8', 'text/plain'];

// --- Order, limit, duplicates ----------------------------------------------
let h = new H.History();
for (const t of ['one', 'two', 'three'])
    h.add(H.textItem(t), TEXT);
check('newest first', texts(h), ['three', 'two', 'one']);

h.add(H.textItem('one'), TEXT);
check('a duplicate moves to the top, not twice', texts(h), ['one', 'three', 'two']);
check('a duplicate keeps its id', h.items[0].id, 1);

h = new H.History();
for (let i = 1; i <= 30; i++)
    h.add(H.textItem(`copy ${i}`), TEXT);
check('limit: 25 kept', h.items.length, 25);
check('limit: the oldest go first', [texts(h)[0], texts(h)[24]], ['copy 30', 'copy 6']);
check('LIMIT is 25', H.LIMIT, 25);

// --- Skipped copies --------------------------------------------------------
h = new H.History();
check('password-manager copy skipped', h.add(H.textItem('hunter2'), KEEPASS), false);
check('secret by presence of the hint alone, whatever else is offered',
    h.add(H.textItem('x'), ['x-kde-passwordManagerHint']), false);
check('nothing kept from secrets', h.items.length, 0);
check('isSecret', [H.isSecret(KEEPASS), H.isSecret(TEXT)], [true, false]);

check('text over 10 MB skipped', h.add(H.textItem('a'.repeat(H.MAX_BYTES + 1)), TEXT), false);
check('text of exactly 10 MB kept', h.add(H.textItem('a'.repeat(H.MAX_BYTES)), TEXT), true);
check('size counts UTF-8 bytes', H.textItem('æøå').size, 6);
check('empty or blank text skipped', [h.add(H.textItem(''), TEXT), h.add(H.textItem(' \n\t'), TEXT)],
    [false, false]);
check('image over 10 MB skipped', h.add(H.imageItem(new Uint8Array(H.MAX_BYTES + 1)), ['image/png']), false);

// --- Images ----------------------------------------------------------------
h = new H.History();
const png = n => new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, n]);
h.add(H.textItem('text'), TEXT);
h.add(H.imageItem(png(1)), ['image/png']);
h.add(H.imageItem(png(2)), ['image/png']);
check('images listed with text, newest first', texts(h), ['<image 9>', '<image 9>', 'text']);
h.add(H.imageItem(png(1)), ['image/png']);
check('the same picture again moves to the top', h.items.map(i => i.data?.[8] ?? i.text), [1, 2, 'text']);
check('image keeps its bytes', Array.from(h.items[0].data), Array.from(png(1)));

// --- Delete and clear ------------------------------------------------------
h = new H.History();
for (const t of ['a', 'b', 'c'])
    h.add(H.textItem(t), TEXT);
h.remove(h.items[1].id);
check('delete removes only that item', texts(h), ['c', 'a']);
check('get finds by id', h.get(h.items[1].id)?.text, 'a');
h.clear();
check('clear empties the list', h.items.length, 0);
h.add(H.textItem('a'), TEXT);
check('a cleared copy can come back', texts(h), ['a']);

// --- What to read from a copy ----------------------------------------------
check('pick: text, UTF-8 preferred', H.pick(['UTF8_STRING', 'text/plain', 'text/plain;charset=utf-8']),
    {kind: 'text', mime: 'text/plain;charset=utf-8'});
check('pick: picture only', H.pick(['image/png']), {kind: 'image', mime: 'image/png'});
check('pick: text and picture (a spreadsheet) keeps the text', H.pick(['image/png', 'text/plain'])?.kind, 'text');
check('pick: secret is nothing', H.pick(KEEPASS), null);
check('pick: files or other types are nothing', H.pick(['x-special/gnome-copied-files', 'image/jpeg']), null);
check('pick: empty clipboard is nothing', H.pick([]), null);
check('paste keys: Ctrl+V in apps', H.pasteKeys('org.gnome.TextEditor'), ['Control_L', 'v']);
check('paste keys: Ctrl+Shift+V in terminals', [H.pasteKeys('org.gnome.Ptyxis'), H.pasteKeys(null)],
    [['Control_L', 'Shift_L', 'v'], ['Control_L', 'v']]);

// --- Preview and language --------------------------------------------------
check('preview: one line, spaces squeezed', H.preview('  first\n\tsecond  line \n'), 'first second line');
check('preview: long text cut with …', H.preview('x'.repeat(100), 10), `${'x'.repeat(9)}…`);
check('Danish texts for da_DK', H.texts(['da_DK.UTF-8', 'da_DK', 'da', 'C']).clear, 'Ryd alle');
check('Danish texts for plain da', H.texts(['da', 'C']).title, 'Udklipsholder');
check('English otherwise', [H.texts(['en_GB.UTF-8', 'C']).clear, H.texts(['C']).clear, H.texts([]).clear,
    H.texts(['dam']).clear], ['Clear all', 'Clear all', 'Clear all', 'Clear all']);

if (failed) {
    print(`${failed} failed`);
    system.exit(1);
}
