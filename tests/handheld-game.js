// Tests for the game-in-front rule (game.js, spec 024).
//   gjs -m tests/handheld-game.js [DIR]   DIR holds game.js; default: the source tree
// Prints PASS/FAIL lines and exits 1 on any failure.
import system from 'system';

const here = import.meta.url.replace(/\/[^/]*$/, '');
const dir = system.programArgs[0] ??
    `${here.replace('file://', '')}/../packages/handheld/usr/share/gnome-shell/extensions/handheld@beslintu.github.io`;
const G = await import(`file://${dir}/game.js`);

let failed = 0;
const w = (wmClass, appId = null, fullscreen = false) => ({wmClass, appId, fullscreen});
for (const [name, win, want] of [
    ['the Steam client', w('steam', 'steam.desktop'), true],
    ['Steam as Flatpak', w('steam', 'com.valvesoftware.Steam.desktop'), true],
    ['a Steam game (steam_app_1091500)', w('steam_app_1091500'), true],
    ['a Proton game Steam started outside its own id', w('steam_proton'), true],
    ['an umu game from Heroic', w('umu-1234'), true],
    ['a Wine program (Setup.exe)', w('Setup.exe'), true],
    ['Wine\'s own window', w('wine'), true],
    ['gamescope', w('gamescope'), true],
    ['any fullscreen window', w('brave-browser', 'brave-browser.desktop', true), true],
    ['Brave in a window', w('brave-browser', 'brave-browser.desktop'), false],
    ['Files', w('org.gnome.Nautilus', 'org.gnome.Nautilus.desktop'), false],
    ['Heroic\'s launcher window itself', w('heroic', 'com.heroicgameslauncher.hgl.desktop'), false],
    ['a window without a class', w(null), false],
    ['no window in front', null, false],
]) {
    const got = G.isGame(win);
    print(`${got === want ? 'PASS' : 'FAIL'}  ${name}: ${want ? 'game' : 'desktop'}`);
    failed += got !== want;
}
// The Controller tile.
for (const [setting, game, sub, tap] of [
    ['auto', false, 'Auto · Desktop', 'game'],
    ['auto', true, 'Auto · Game', 'desktop'],
    ['desktop', true, 'Desktop', 'game'],
    ['game', false, 'Game', 'auto'],
    ['game', true, 'Game', 'desktop'],
]) {
    const got = [G.subtitle(setting, game), G.tapSetting(setting, game)];
    const ok = got[0] === sub && got[1] === tap;
    print(`${ok ? 'PASS' : 'FAIL'}  tile: ${setting}, ${game ? 'a game' : 'no game'} in front: "${sub}", a tap sets ${tap}${ok ? '' : ` (got ${got})`}`);
    failed += !ok;
}

print(failed ? `${failed} FAILED` : 'ALL PASSED');
system.exit(failed ? 1 : 0);
