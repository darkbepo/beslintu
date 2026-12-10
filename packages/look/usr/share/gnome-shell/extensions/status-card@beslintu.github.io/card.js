// What the Beslintu status card shows (disks, temperatures, power, updates). Pure functions only: no GNOME Shell
// imports, so the release test runs them with plain gjs (tests/status-card.js).

const GB = 1024 ** 3;

// Filesystems a person would call a disk.
const REAL_FS = new Set(['ext4', 'ext3', 'btrfs', 'xfs', 'ntfs', 'ntfs3', 'fuseblk',
    'exfat', 'vfat', 'f2fs']);
const USER_ROOTS = ['/media/', '/run/media/', '/mnt/'];

export const DISK_AMBER = 85;   // % used
export const DISK_RED = 95;

// /proc/self/mounts escapes space, tab, newline and backslash as \ooo.
const unescape = s => s.replace(/\\([0-7]{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));

export function parseMounts(text) {
    return text.split('\n').filter(l => l.trim()).map(l => {
        const [device, mountpoint, fstype, options = ''] = l.split(' ');
        return {device: unescape(device), mountpoint: unescape(mountpoint), fstype,
            options: options.split(',')};
    });
}

function diskName(mountpoint) {
    if (mountpoint === '/')
        return 'System';
    if (mountpoint === '/home')
        return 'Home';
    return mountpoint.slice(mountpoint.lastIndexOf('/') + 1);
}

// The mounts that get a line on the card, in mount order, one per device.
export function pickDisks(mounts) {
    const seen = new Set();
    const out = [];
    for (const m of mounts) {
        const mp = m.mountpoint;
        const shown = mp === '/' || mp === '/home' ||
            USER_ROOTS.some(r => mp.startsWith(r) && mp.length > r.length);
        if (!shown || !REAL_FS.has(m.fstype) || m.options.includes('ro'))
            continue;
        if (seen.has(m.device))
            continue;
        seen.add(m.device);
        out.push({name: diskName(mp), mountpoint: mp, device: m.device});
    }
    return out;
}

export function level(value, amber, red) {
    if (value >= red)
        return 'red';
    if (value >= amber)
        return 'amber';
    return 'normal';
}

// Windows-style sizes: binary units, called GB and TB.
export function formatSize(bytes) {
    if (bytes >= 1000 * GB) {
        const tb = bytes / (1024 * GB);
        return `${tb.toFixed(tb < 10 ? 1 : 0)} TB`;
    }
    const gb = bytes / GB;
    return `${gb < 10 ? gb.toFixed(1) : Math.round(gb)} GB`;
}

// One disk line, or null for filesystems under 1 GB (they aren't disks to a user).
export function diskLine(disk, size, free) {
    if (!(size >= GB))
        return null;
    const used = Math.min(1, Math.max(0, (size - free) / size));
    return {
        name: disk.name,
        text: `${formatSize(free)} free of ${formatSize(size)}`,
        used,
        level: level(used * 100, DISK_AMBER, DISK_RED),
    };
}

// --- Temperatures ----------------------------------------------------------
// A chip is one /sys/class/hwmon/hwmonN, read by the extension as
//   {id: 'hwmon8', name: 'k10temp', temps: [{n: 1, label: 'Tctl'}, ...]}.
// pickSensors decides which sensors the card shows: the CPU and the GPU(s),
// together on one line.

export const HOT = {amber: 85, red: 95};   // degrees Celsius

const CPU_CHIPS = {k10temp: ['Tctl', 'Tdie'], zenpower: ['Tdie', 'Tctl'], coretemp: ['Package id 0']};
const GPU_CHIPS = {amdgpu: ['edge'], nouveau: [], i915: ['pkg'], xe: ['pkg']};

function preferred(chip, labels) {
    for (const l of labels) {
        const t = chip.temps.find(x => x.label === l);
        if (t)
            return t;
    }
    return chip.temps[0];
}

// Returns [{name, chip, n, amber, red}]: the CPU first, then the GPU(s).
export function pickSensors(chips) {
    const out = [];
    const withTemps = chips.filter(c => c.temps.length);
    const add = (name, chip, t) => out.push({name, chip: chip.id, n: t.n, ...HOT});

    const cpu = withTemps.find(c => c.name in CPU_CHIPS);
    if (cpu)
        add('CPU', cpu, preferred(cpu, CPU_CHIPS[cpu.name]));

    const gpus = withTemps.filter(c => c.name in GPU_CHIPS);
    gpus.forEach((g, i) => add(gpus.length > 1 ? `GPU ${i + 1}` : 'GPU', g,
        preferred(g, GPU_CHIPS[g.name])));
    // No GPU sensor (NVIDIA's driver has none): the power meter's gpu_c,
    // hidden while it has no reading.
    if (!gpus.length)
        out.push({name: 'GPU', power: true, ...HOT});
    return out;
}

export function tempReading(sensor, celsius) {
    if (typeof celsius !== 'number' || !Number.isFinite(celsius) || celsius <= -40)
        return null;
    return {
        name: sensor.name,
        text: `${Math.round(celsius)} °C`,
        level: level(celsius, sensor.amber, sensor.red),
    };
}

// --- Power (spec 012) ------------------------------------------------------
// The root service beslintu-power writes /run/beslintu-power/power every 5 s:
// time=, kind=desktop|laptop and, when a sensor exists, cpu_w=, gpu_w= and
// battery_w= (only while discharging). The card turns that into one row.

export const REST_W = {desktop: 25, laptop: 4};   // board, RAM, disks, fans, screen
export const PSU_EFFICIENCY = 0.88;               // desktops only; laptops measure DC
export const POWER_STALE_S = 30;                  // older file: the service is gone

export function parsePower(text) {
    if (typeof text !== 'string')
        return null;
    const out = {};
    const keys = {time: 'time', cpu_w: 'cpu', gpu_w: 'gpu', gpu_c: 'gpuTemp', battery_w: 'battery'};
    for (const line of text.split('\n')) {
        const [k, v] = line.split('=', 2);
        if (k === 'kind' && (v === 'desktop' || v === 'laptop'))
            out.kind = v;
        else if (k in keys && v !== '' && Number.isFinite(Number(v)))
            out[keys[k]] = Number(v);
    }
    return out;
}

// The NVIDIA GPU's temperature from a fresh power file, else undefined.
export function powerTemp(p, nowS) {
    if (!p || !Number.isFinite(p.time) || nowS - p.time > POWER_STALE_S)
        return undefined;
    return p.gpuTemp;
}

export function formatWatts(w) {
    if (w === 0)
        return '0 W';
    return `${w < 10 ? w.toFixed(1) : Math.round(w)} W`;
}

// {name, text, parts} for the Power row, or null when there is nothing to show.
export function powerReading(p, nowS) {
    if (!p || !Number.isFinite(p.time) || nowS - p.time > POWER_STALE_S)
        return null;
    const kind = p.kind ?? 'desktop';
    const parts = [];
    if (p.cpu !== undefined)
        parts.push(`CPU ${formatWatts(p.cpu)}`);
    if (p.gpu !== undefined)
        parts.push(`GPU ${formatWatts(p.gpu)}`);
    if (p.battery !== undefined) {
        parts.push('battery');
        return {name: 'Power', text: formatWatts(p.battery), parts: parts.join(' · ')};
    }
    if (p.cpu === undefined && p.gpu === undefined)
        return null;
    const measured = (p.cpu ?? 0) + (p.gpu ?? 0);
    const total = kind === 'desktop'
        ? measured / PSU_EFFICIENCY + REST_W.desktop
        : measured + REST_W.laptop;
    return {name: 'Power', text: `≈ ${formatWatts(total)}`, parts: parts.join(' · ')};
}

// --- Updates ----------------------------------------------------------------
export const UPDATES_AMBER_DAYS = 14;
export const UPDATES_RED_DAYS = 30;

// When the PC last updated: the newest of the stamps (seconds), or null.
export function lastUpdate(stamps) {
    const known = stamps.filter(s => Number.isFinite(s));
    return known.length ? Math.max(...known) : null;
}

const dayStart = s => {
    const d = new Date(s * 1000);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

// {text, level} for the card's last line, or null without a Beslintu version.
// Days count in local calendar days; a long gap turns amber, then red.
export function updateLine(version, updatedS, nowS) {
    if (!version)
        return null;
    if (!Number.isFinite(updatedS))
        return {text: `Beslintu ${version}`, level: 'normal'};
    const days = Math.max(0, Math.round((dayStart(nowS) - dayStart(updatedS)) / 86400000));
    let when;
    if (days === 0)
        when = 'updated today';
    else if (days === 1)
        when = 'updated yesterday';
    else if (days < UPDATES_RED_DAYS)
        when = `updated ${days} days ago`;
    else
        when = `not updated for ${days} days`;
    const lvl = days >= UPDATES_RED_DAYS ? 'red' : days >= UPDATES_AMBER_DAYS ? 'amber' : 'normal';
    return {text: `Beslintu ${version} · ${when}`, level: lvl};
}
