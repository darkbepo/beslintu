// Pure part of the Windows-programs loading indicator (spec 028), tested by
// tests/windows-starting.js. run-windows writes one JSON file per program it
// starts: {pid, name, classes, started}; the indicator spins until a window
// of one of those classes appears, the program ends, or MAX_S pass.

export const MAX_S = 600;

export function parse(text) {
    let o;
    try {
        o = JSON.parse(text);
    } catch {
        return null;
    }
    if (!o || typeof o.name !== 'string' || !Array.isArray(o.classes) || !Number.isInteger(o.pid))
        return null;
    return {
        pid: o.pid,
        name: o.name,
        classes: o.classes.filter(c => typeof c === 'string' && c).map(c => c.toLowerCase()),
        started: Number(o.started) || 0,
    };
}

export function matches(entry, wmClass) {
    return Boolean(wmClass) && entry.classes.includes(String(wmClass).toLowerCase());
}

// Programs still starting: not seen with a window yet, not too old.
export function waiting(entries, seen, now) {
    return entries.filter(e => !seen.has(e.pid) && now - e.started < MAX_S);
}

export function label(list) {
    if (list.length === 0)
        return null;
    if (list.length === 1)
        return `Starting ${list[0].name}…`;
    return `Starting ${list[0].name} and ${list.length - 1} more…`;
}
