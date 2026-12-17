// What Ally Control Center shows and runs (spec 021). Pure functions only:
// no GTK imports, so the release test runs them with plain gjs
// (tests/ally-control-center.js). The handheld helper writes the status
// file; the app only reads it and asks the helper for every change.

const HELPER = ['pkexec', '/usr/lib/beslintu/handheld/handheld'];
export const STATUS_PATH = '/run/beslintu-handheld/status.json';
const RANGE = [7, 30];   // watts, when the driver gives no range

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const isCurve = c => Array.isArray(c) && c.length >= 2 &&
    c.every(p => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]));

// The status file's text (null: no file) as the page's model. Anything
// unexpected, or no driver, gives {available: false}.
export function parseStatus(text) {
    let s;
    try {
        s = JSON.parse(text ?? '');
    } catch (e) {
        return {available: false};
    }
    if (!s || typeof s !== 'object' || Array.isArray(s) || s.available !== true)
        return {available: false};
    const l = s.limit ?? {};
    const min = isNum(l.min) ? l.min : RANGE[0], max = isNum(l.max) && l.max > min ? l.max : Math.max(min, RANGE[1]);
    const curve = isCurve(s.fan_curve) ? s.fan_curve : null;
    const g = s.gpu_memory ?? {};
    const profiles = Array.isArray(s.profiles) ? s.profiles.filter(n => typeof n === 'string' && n) : [];
    return {
        available: true,
        manual: s.manual === true,
        source: s.power_source === 'battery' ? 'battery' : 'plugged',
        limit: {battery: isNum(l.battery) ? l.battery : min, plugged: isNum(l.plugged) ? l.plugged : max, min, max},
        curve,
        curveDefault: isCurve(s.fan_curve_default) ? s.fan_curve_default : null,
        curveAvailable: curve !== null && s.fan_curve_available === true,
        boost: typeof s.boost === 'boolean' ? s.boost : null,
        gpu: {
            current: typeof g.current === 'string' ? g.current : null,
            choices: Array.isArray(g.choices) ? g.choices.filter(c => typeof c === 'string') : [],
            pending: typeof g.pending === 'string' ? g.pending : null,
        },
        profiles,
        profile: profiles.includes(s.profile) ? s.profile : null,
    };
}

// A name the helper takes for a new or renamed profile (spec 027).
export function goodProfileName(name, taken = []) {
    return typeof name === 'string' && name.trim().length > 0 && name.length <= 32 &&
        !/[\x00-\x1f\x7f]/.test(name) && !taken.includes(name);
}

// The driver's GPU memory values are gigabytes; 0 lets the firmware choose.
export function gpuLabel(v) {
    if (v === '0')
        return 'Auto';
    return /^[1-9][0-9]*$/.test(v ?? '') ? `${v} GB` : String(v);
}

// The curve with point i dragged to pct %: never slower when hotter, so the
// later points rise with it and the earlier ones fall with it. The last
// point stays at full speed (the helper insists on it too).
export function dragCurve(curve, i, pct) {
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    const last = curve.length - 1;
    return curve.map(([t, q], j) => {
        if (j === last)
            return [t, 100];
        if (j === i)
            return [t, p];
        return [t, j > i ? Math.max(q, p) : Math.min(q, p)];
    });
}

// The point a touch at temperature t takes: the nearest column, up or down
// anywhere; never the last point, which stays at full speed.
export function pointAt(curve, t) {
    if (!curve?.length)
        return null;
    let best = null;
    for (let i = 0; i < curve.length - 1; i++) {
        if (best === null || Math.abs(curve[i][0] - t) < Math.abs(curve[best][0] - t))
            best = i;
    }
    return best;
}

export function curveArg(curve) {
    return curve.map(([t, p]) => `${t}:${p}`).join(',');
}

const words = s => (s ?? '').trim().split(/\s+/).filter(Boolean);

export function helperCommand(args, prefix) {
    const p = words(prefix);
    return [...(p.length ? p : HELPER), ...args];
}

export function limitArgs(source, watts) {
    return ['limit', source, String(Math.round(watts))];
}

export function manualArgs(on) {
    return ['manual', on ? 'on' : 'off'];
}

// --toggle (the Armoury Crate button): close the window when it is in front,
// otherwise open it or bring it to the front.
export function toggleAction(hasWindow, isActive) {
    return hasWindow && isActive ? 'close' : 'open';
}

export function summary(m) {
    if (!m.available)
        return 'unavailable';
    const b = m.boost === null ? 'unknown' : m.boost ? 'on' : 'off';
    return `manual=${m.manual ? 'on' : 'off'} battery=${m.limit.battery} plugged=${m.limit.plugged} ` +
        `range=${m.limit.min}-${m.limit.max} boost=${b} gpu=${m.gpu.current === null ? 'none' : gpuLabel(m.gpu.current)} ` +
        `pending=${m.gpu.pending === null ? 'none' : gpuLabel(m.gpu.pending)} curve=${m.curve ? `${m.curve.length} points` : 'none'} ` +
        `profiles=${m.profiles.length} profile=${m.profile ?? 'none'}`;
}

// Controller page (spec 024): controller-mode's values in the order shown,
// with their labels; an unknown value shows as Auto.
export const CONTROLLER_MODES = [
    ['auto', 'Automatic', 'Works the desktop; a plain Xbox controller while a game is in front'],
    ['desktop', 'Desktop', 'Always works the desktop, also in games'],
    ['game', 'Game', 'Always a plain Xbox controller'],
];

export function controllerIndex(nick) {
    return Math.max(0, CONTROLLER_MODES.findIndex(([n]) => n === nick));
}

// What the controller does in desktop mode, as the page lists it.
export const DESKTOP_MAP = [
    ['Right stick', 'Moves the pointer'], ['D-pad or left stick', 'Arrow keys: pick things'],
    ['A', 'Opens what is picked, or clicks after the pointer moved'], ['Right trigger', 'Click'],
    ['B or left trigger', 'Right-click'], ['X', 'On-screen keyboard'], ['Y', 'Enter'],
    ['View', 'Escape'], ['Menu', 'App grid'], ['Bumpers', 'Switch windows'],
];
