// What the handheld additions to GNOME's Power Mode menu show and run
// (spec 021). Pure functions only: no GNOME Shell imports, so the release
// test runs them with plain gjs (tests/handheld-menu.js). The handheld
// helper writes the status file; the menu only reads it and asks the helper.

export const MANUAL_LABEL = 'Manual';
export const APP_LABEL = 'Settings…';   // opens Ally Control Center
export const MANUAL_ICON = 'speedometer-symbolic';

const STATUS_PATH = '/run/beslintu-handheld/status.json';
const HELPER = ['pkexec', '/usr/lib/beslintu/handheld/handheld'];
const APP = ['ally-control-center'];

const OFF = Object.freeze({available: false, manual: false});

// The status file's text (null: no file) as {available, manual}. Anything
// unexpected, or no driver, counts as nothing to show.
export function parseStatus(text) {
    let s;
    try {
        s = JSON.parse(text ?? '');
    } catch (e) {
        return {...OFF};
    }
    if (!s || typeof s !== 'object' || Array.isArray(s) || s.available !== true)
        return {...OFF};
    return {available: true, manual: s.manual === true};
}

// What to change on GNOME's Power Mode toggle for a status and GNOME's active
// profile (null: not known yet). Manual runs on the performance profile; if
// another profile became active (chosen in GNOME's menu or Settings), Manual
// is over: `leave` asks the extension to switch it off.
export function view(status, profile) {
    const none = {shown: status.available, manual: false, subtitle: null, iconName: null, leave: false};
    if (!status.available || !status.manual)
        return none;
    if (profile !== null && profile !== 'performance')
        return {...none, leave: true};
    return {shown: true, manual: true, subtitle: MANUAL_LABEL, iconName: MANUAL_ICON, leave: false};
}

const words = s => (s ?? '').trim().split(/\s+/).filter(Boolean);

export function manualCommand(on, prefix) {
    const p = words(prefix);
    return [...(p.length ? p : HELPER), 'manual', on ? 'on' : 'off'];
}

export function appCommand(override) {
    const o = words(override);
    return o.length ? o : [...APP];
}

export function statusPath(override) {
    return override || STATUS_PATH;
}
