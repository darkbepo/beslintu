// What the Beslintu Fans menu shows and runs. Pure functions only: no GNOME
// Shell imports, so the release test runs them with plain gjs
// (tests/fans-menu.js). The fan helper (/usr/lib/beslintu/hardware/fans)
// writes the status file; the menu only reads it and asks the helper to switch.

export const MODES = ['quiet', 'balanced', 'performance'];
export const LABELS = {quiet: 'Quiet', balanced: 'Balanced', performance: 'Performance'};
export const CASE_FANS_LABEL = 'Control case fans too…';

const STATUS_PATH = '/run/beslintu-fans/status.json';
const SWITCH_PREFIX = ['pkexec', '/usr/lib/beslintu/hardware/fans'];
const CASE_FANS = '/usr/lib/beslintu/hardware/case-fans';

const NOT_READY = Object.freeze({ready: false, mode: null, fans: 0, needsDriver: false, driverInstalled: false});

// The status file's text (null: no file) as {ready, mode, fans, needsDriver,
// driverInstalled}. Anything unexpected counts as not ready; `fans` (the CPU
// and case fans Beslintu drives) missing or odd counts as none.
export function parseStatus(text) {
    let s;
    try {
        s = JSON.parse(text ?? '');
    } catch (e) {
        return {...NOT_READY};
    }
    if (!s || typeof s !== 'object' || Array.isArray(s) || s.ready !== true)
        return {...NOT_READY};
    return {
        ready: true,
        mode: MODES.includes(s.mode) ? s.mode : null,
        fans: Number.isInteger(s.fans) && s.fans > 0 ? s.fans : 0,
        needsDriver: s.needs_driver === true,
        driverInstalled: s.driver_installed === true,
    };
}

// What the Quick Settings toggle and its menu show for a parsed status.
// No fan Beslintu can drive (fans 0): no modes, the BIOS keeps control, and
// the toggle is there only to offer the case-fan driver.
export function menuModel(status) {
    const caseFans = status.ready && status.needsDriver && !status.driverInstalled;
    if (status.ready && status.fans === 0)
        return {visible: caseFans, title: 'Fans', subtitle: 'BIOS control', checked: false, items: [], caseFans};
    const mode = status.ready ? status.mode : null;
    return {
        visible: status.ready,
        title: 'Fans',
        subtitle: mode ? LABELS[mode] : 'Not set',
        checked: mode !== null,   // "a mode is active"; there is no off
        items: MODES.map(m => ({mode: m, label: LABELS[m], active: m === mode})),
        caseFans,
    };
}

// A command prefix from the environment (tests only), split on spaces.
const words = s => (s ?? '').trim().split(/\s+/).filter(Boolean);

// The command that switches to `mode`; null for anything but a known mode.
export function switchCommand(mode, prefix) {
    if (!MODES.includes(mode))
        return null;
    const p = words(prefix);
    return [...(p.length ? p : SWITCH_PREFIX), 'set', mode];
}

export function caseFansCommand(override) {
    const o = words(override);
    return o.length ? o : [CASE_FANS];
}

export function statusPath(override) {
    return override || STATUS_PATH;
}
