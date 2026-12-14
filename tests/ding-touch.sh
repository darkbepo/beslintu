#!/bin/bash
# ding-touch (spec 023): hold a finger still on Ubuntu's desktop icons for
# their menu. Runs the script against copies of the real DING folder.
#   tests/ding-touch.sh SCRIPT DATA_DIR [DING_DIR]
# DATA_DIR holds ding-touch.patch and beslintuLongPress.js.
SCRIPT=$1 DATA=$2 DING=${3:-/usr/share/gnome-shell/extensions/ding@rastersoft.com}
failed=0
check(){ local n="$1"; shift; if "$@"; then echo "PASS  $n"; else echo "FAIL  $n"; failed=$((failed+1)); fi; }
[ -f "$DING/app/desktopIconItem.js" ] || { echo "PASS  (skipped: no Ubuntu desktop icons here)"; exit 0; }
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fresh(){ rm -rf "$T/ext"; cp -r "$DING" "$T/ext"; }
run(){ BESLINTU_DING="$T/ext" BESLINTU_DING_TOUCH="$DATA" sh "$SCRIPT" "$@"; }
sums(){ (cd "$T/ext" && find . -type f | sort | xargs md5sum); }

fresh; sums > "$T/stock"
OUT=$(run 2>&1)
check "applies to this DING: both files and the module" bash -c "grep -q beslintuLongPress '$T/ext/app/desktopIconItem.js' && grep -q beslintuLongPress '$T/ext/app/desktopGrid.js' && test -s '$T/ext/app/beslintuLongPress.js'"
check "Ubuntu's files kept beside them" bash -c "cmp -s '$DING/app/desktopIconItem.js' '$T/ext/app/desktopIconItem.js.beslintu-orig' && cmp -s '$DING/app/desktopGrid.js' '$T/ext/app/desktopGrid.js.beslintu-orig'"
cat > "$T/load.js" <<EOF
imports.gi.versions.Gtk = '3.0'; imports.gi.versions.Gdk = '3.0';
imports.searchPath.unshift('$T/ext/app');
imports.beslintuLongPress; imports.desktopIconItem; imports.desktopGrid;
EOF
check "patched modules load in gjs (GTK 3)" gjs "$T/load.js"
sums > "$T/once"; run >/dev/null 2>&1; sums > "$T/twice"
check "run again: nothing changes" cmp -s "$T/once" "$T/twice"

run --remove
sums > "$T/removed"
check "--remove: Ubuntu's files back, byte for byte, nothing left" cmp -s "$T/stock" "$T/removed"

# An Ubuntu update the patch doesn't fit: DING's files replaced (our copies of
# the old ones still lying there), and the lines the patch needs changed.
fresh; run >/dev/null 2>&1
cp "$DING/app/desktopIconItem.js" "$T/ext/app/desktopIconItem.js"
cp "$DING/app/desktopGrid.js" "$T/ext/app/desktopGrid.js"
sed -i 's/const SignalManager = imports.signalManager;/const SignalManager = imports.signalManager; \/\/ changed/' "$T/ext/app/desktopIconItem.js"
cp "$T/ext/app/desktopIconItem.js" "$T/new"
OUT=$(run 2>&1); RC=$?
printf '%s\n' "$OUT" > "$T/out"
check "update the patch doesn't fit: exit 0, says so" bash -c "[ $RC = 0 ] && grep -q 'fit this version' '$T/out'"
check "... Ubuntu's new files untouched, no module, no old copies" bash -c "cmp -s '$T/new' '$T/ext/app/desktopIconItem.js' && ! grep -q beslintuLongPress '$T/ext/app/desktopGrid.js' && ! test -e '$T/ext/app/beslintuLongPress.js' && ! ls '$T/ext/app/'*.beslintu-orig 2>/dev/null"

# An Ubuntu update the patch still fits: patched again, its new files kept.
fresh; run >/dev/null 2>&1
cp "$DING/app/desktopIconItem.js" "$T/ext/app/desktopIconItem.js"
cp "$DING/app/desktopGrid.js" "$T/ext/app/desktopGrid.js"
run >/dev/null 2>&1
check "update the patch fits: patched again" bash -c "grep -q beslintuLongPress '$T/ext/app/desktopIconItem.js' && cmp -s '$DING/app/desktopIconItem.js' '$T/ext/app/desktopIconItem.js.beslintu-orig'"

# An older Beslintu patch in place (an earlier release): replaced by this one.
fresh; run >/dev/null 2>&1
sed -i 's|// Beslintu (spec 023): hold a finger still on an icon|// Beslintu (spec 023), older: hold a finger still on an icon|' "$T/ext/app/desktopIconItem.js"
run >/dev/null 2>&1
check "an older Beslintu patch is replaced by this one" bash -c "! grep -q 'older: hold' '$T/ext/app/desktopIconItem.js' && grep -q beslintuLongPress '$T/ext/app/desktopIconItem.js' && cmp -s '$DING/app/desktopIconItem.js' '$T/ext/app/desktopIconItem.js.beslintu-orig'"

# DING removed by the user: our files go too.
fresh; run >/dev/null 2>&1
rm -f "$T/ext/app/desktopIconItem.js" "$T/ext/app/desktopGrid.js"
run >/dev/null 2>&1
check "DING removed: our module and copies go too" bash -c "! ls '$T/ext/app/'beslintu* '$T/ext/app/'*.beslintu-orig 2>/dev/null"

# The long press itself, with fake events (touch only, held still, cancels).
cat > "$T/hold.js" <<EOF
imports.gi.versions.Gdk = '3.0';
const {GLib, Gdk} = imports.gi;
imports.searchPath.unshift('$DATA');
const L = imports.beslintuLongPress; L.HOLD_MS = 40;
const ev = (src, x = 10, y = 10, button = 1) => ({get_button: () => [true, button], copy() { return this; },
    get_source_device: () => ({get_source: () => src}), get_root_coords: () => [true, x, y], get_time: () => 777, button: {time: 0}});
const T = Gdk.InputSource.TOUCHSCREEN, M = Gdk.InputSource.MOUSE;
function run(steps) {   // -> how many times the menu opened (and the hold counted)
    let n = 0, held = 0; const h = new L.LongPress(() => n++, () => held++); steps(h);
    const loop = GLib.MainLoop.new(null, false);
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => { loop.quit(); return false; }); loop.run();
    h.release(ev(T));   // the finger lifts
    return [n, held].join();
}
const r = {
    'finger held still, lifted: hold counts, then the menu once': run(h => h.press(ev(T))) === '1,1',
    'mouse held: nothing': run(h => h.press(ev(M))) === '0,0',
    'finger lifted early: nothing (a tap)': run(h => { h.press(ev(T)); h.release(ev(T)); }) === '0,0',
    'finger moved (a drag): nothing': run(h => { h.press(ev(T)); h.motion(ev(T, 40, 10)); }) === '0,0',
    'finger wobbles a little: menu': run(h => { h.press(ev(T)); h.motion(ev(T, 15, 14)); }) === '1,1',
    'press returns false (DING still handles it)': new L.LongPress(() => {}).press(ev(M)) === false,
};
for (const [k, v] of Object.entries(r)) print((v ? 'PASS  ' : 'FAIL  ') + 'hold: ' + k);
EOF
OUT=$(gjs "$T/hold.js" 2>&1); echo "$OUT"; failed=$((failed + $(grep -c '^FAIL' <<<"$OUT")))
grep -q '^PASS' <<<"$OUT" || { echo "FAIL  hold: gjs test ran"; failed=$((failed+1)); }

[ $failed = 0 ] && echo "ALL PASSED" || { echo "$failed FAILED"; exit 1; }
