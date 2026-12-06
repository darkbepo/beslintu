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
//   {id: 'hwmon8', name: 'k10temp', device: '/sys/devices/...',
//    temps: [{n: 1, label: 'Tctl', max: 85.8 | null, crit: 86.8 | null}]}
// (degrees Celsius). pickSensors decides which become card lines.

export const HOT = {amber: 85, red: 95};          // CPU and GPU
export const DISK_HOT = {amber: 70, red: 80};     // when the drive reports no limits

const CPU_CHIPS = {k10temp: ['Tctl', 'Tdie'], zenpower: ['Tdie', 'Tctl'], coretemp: ['Package id 0']};
const GPU_CHIPS = {amdgpu: ['edge'], nouveau: [], i915: ['pkg'], xe: ['pkg']};
const DISK_CHIPS = {nvme: ['Composite'], drivetemp: []};

// The device a hwmon directory belongs to: .../nvme/nvme0/hwmon4 -> .../nvme/nvme0,
// .../0:0:0:0/hwmon/hwmon5 -> .../0:0:0:0.
export function hwmonDevice(path) {
    return path.replace(/\/hwmon\/hwmon\d+$|\/hwmon\d+$/, '');
}

// Resolves a sysfs link target against the link's folder ('..' and '.').
export function resolveLink(dir, target) {
    if (target.startsWith('/'))
        return target;
    const parts = dir.split('/').filter(Boolean);
    for (const p of target.split('/')) {
        if (p === '..')
            parts.pop();
        else if (p && p !== '.')
            parts.push(p);
    }
    return `/${parts.join('/')}`;
}

function preferred(chip, labels) {
    for (const l of labels) {
        const t = chip.temps.find(x => x.label === l);
        if (t)
            return t;
    }
    return chip.temps[0];
}

const sane = v => typeof v === 'number' && v >= 40 && v <= 125;

function diskLimits(t) {
    if (sane(t.max) && sane(t.crit) && t.crit > t.max)
        return {amber: t.max, red: t.crit};
    if (sane(t.crit))
        return {amber: t.crit - 10, red: t.crit};
    if (sane(t.max))
        return {amber: t.max, red: t.max + 10};
    return DISK_HOT;
}

// rootBlock: the sysfs path of the block device holding / (or null).
// Returns [{name, chip, n, amber, red}], CPU first, then GPU(s), then one disk.
export function pickSensors(chips, rootBlock) {
    const out = [];
    const withTemps = chips.filter(c => c.temps.length);
    const add = (name, chip, t, limits) => out.push({name, chip: chip.id, n: t.n, ...limits});

    const cpu = withTemps.find(c => c.name in CPU_CHIPS);
    if (cpu)
        add('CPU', cpu, preferred(cpu, CPU_CHIPS[cpu.name]), HOT);

    const gpus = withTemps.filter(c => c.name in GPU_CHIPS);
    gpus.forEach((g, i) => add(gpus.length > 1 ? `GPU ${i + 1}` : 'GPU', g,
        preferred(g, GPU_CHIPS[g.name]), HOT));

    const disks = withTemps.filter(c => c.name in DISK_CHIPS);
    const disk = disks.find(c => rootBlock && rootBlock.startsWith(`${c.device}/`)) ?? disks[0];
    if (disk) {
        const t = preferred(disk, DISK_CHIPS[disk.name]);
        add('Disk', disk, t, diskLimits(t));
    }
    return out;
}

export function tempLine(sensor, celsius) {
    if (typeof celsius !== 'number' || !Number.isFinite(celsius) || celsius <= -40)
        return null;
    return {
        name: sensor.name,
        text: `${Math.round(celsius)} °C`,
        level: level(celsius, sensor.amber, sensor.red),
    };
}
