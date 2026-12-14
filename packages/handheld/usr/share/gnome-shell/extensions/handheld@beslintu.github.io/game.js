// Is a game in front? (spec 024): the Ally's controller is a plain Xbox pad
// for games and works the desktop otherwise. Pure, tested with gjs
// (tests/handheld-game.js). A window is described by its WM class, its app id
// (Shell.WindowTracker, may be null) and whether it is fullscreen.

// Steam (the client, Big Picture and steam_app_* games), Proton and umu
// (steam_proton, umu-*), Wine (*.exe and wine's own windows) and gamescope.
const GAME_CLASS = [/^steam$/, /^steam_app_/, /^steam_proton/, /^steamwebhelper$/,
    /^umu-/, /\.exe$/, /^wine/, /^gamescope/];
const GAME_APP = [/^steam\.desktop$/, /^com\.valvesoftware\.steam\.desktop$/, /^steam_app_/];

export function isGame(win) {
    if (!win)
        return false;
    if (win.fullscreen)
        return true;
    const cls = (win.wmClass ?? '').toLowerCase();
    const app = (win.appId ?? '').toLowerCase();
    return GAME_CLASS.some(r => r.test(cls)) || GAME_APP.some(r => r.test(app));
}
