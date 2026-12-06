// What the Beslintu status card shows. Pure functions only: no GNOME Shell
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
