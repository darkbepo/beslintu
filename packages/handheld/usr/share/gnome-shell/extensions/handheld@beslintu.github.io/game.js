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

// The Controller tile in Quick Settings: what controller-mode and a game in
// front make of the pad ('desktop' or 'game'), the tile's subtitle, and what
// a tap on the tile sets. The tile is lit while the controller works the
// desktop; a tap flips that: off forces Game, on goes back to Automatic (or
// forces Desktop while a game is in front).
export function effective(setting, game) {
    return setting === 'game' || (setting === 'auto' && game) ? 'game' : 'desktop';
}

export function subtitle(setting, game) {
    const now = effective(setting, game) === 'game' ? 'Game' : 'Desktop';
    return setting === 'auto' ? `Auto · ${now}` : now;
}

export function tapSetting(setting, game) {
    if (effective(setting, game) === 'desktop')
        return 'game';
    return game ? 'desktop' : 'auto';
}

export const MODES = [['auto', 'Automatic'], ['desktop', 'Desktop'], ['game', 'Game']];
