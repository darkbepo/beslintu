// Tests for the status card's pure module (card.js).
//   gjs -m tests/status-card.js [DIR]   DIR holds card.js; default: the source tree
// Prints PASS/FAIL lines and exits 1 on any failure.
import system from 'system';

const here = import.meta.url.replace(/\/[^/]*$/, '');
const dir = system.programArgs[0] ??
    `${here.replace('file://', '')}/../packages/look/usr/share/gnome-shell/extensions/status-card@beslintu.github.io`;
const C = await import(`file://${dir}/card.js`);

let failed = 0;
function check(name, got, want) {
    const g = JSON.stringify(got), w = JSON.stringify(want);
    if (g === w) {
        print(`PASS  ${name}`);
    } else {
        print(`FAIL  ${name}\n      got  ${g}\n      want ${w}`);
        failed++;
    }
}

const GB = 1024 ** 3;

// --- Disks ---------------------------------------------------------------
// The dev disk on the laptop: root and EFI on the enclosure, Ventoy mounted.
const devDisk = `/dev/sda4 / ext4 rw,noatime 0 0
proc /proc proc rw,nosuid,nodev,noexec,relatime 0 0
tmpfs /run tmpfs rw,nosuid,nodev,size=3243620k,mode=755 0 0
/dev/sda3 /boot/efi vfat rw,relatime,fmask=0077 0 0
/var/lib/snapd/snaps/core24_1055.snap /snap/core24/1055 squashfs ro,nodev,relatime 0 0
/dev/sda2 /run/media/manly/VTOYEFI vfat rw,nosuid,nodev,relatime 0 0
/dev/sda1 /run/media/manly/Ventoy exfat rw,nosuid,nodev,relatime 0 0
/dev/sda4 /var/snap/x ext4 rw,noatime 0 0
`;
check('dev disk: system, the two Ventoy partitions; no EFI, snaps or bind mounts',
    C.pickDisks(C.parseMounts(devDisk)).map(d => d.name),
    ['System', 'VTOYEFI', 'Ventoy']);

// A family machine: separate /home, a USB stick with a space in its label,
// a read-only DVD-like mount and a Windows disk under /mnt.
const family = `/dev/nvme0n1p2 / btrfs rw,relatime 0 0
/dev/nvme0n1p3 /home ext4 rw,relatime 0 0
/dev/sdb1 /media/anna/USB\\040STICK vfat rw,nosuid 0 0
/dev/sr0 /media/anna/DVD iso9660 ro 0 0
/dev/sdc1 /media/anna/Photos ext4 ro,nosuid 0 0
/dev/nvme1n1p3 /mnt/windows ntfs3 rw 0 0
/dev/nvme0n1p2 /media/anna/again btrfs rw 0 0
server:/share /mnt/nas nfs4 rw 0 0
/dev/sdd1 /mnt ext4 rw 0 0
`;
check('family: System, Home, USB with a space, Windows; no read-only, NFS or duplicates',
    C.pickDisks(C.parseMounts(family)).map(d => `${d.name}=${d.mountpoint}`),
    ['System=/', 'Home=/home', 'USB STICK=/media/anna/USB STICK', 'windows=/mnt/windows']);

const sys = {name: 'System'};
check('disk line: free of size, used fraction, normal',
    C.diskLine(sys, 187 * GB, 36 * GB),
    {name: 'System', text: '36 GB free of 187 GB', used: 151 / 187, level: 'normal'});
check('disk line: 85 % used is amber', C.diskLine(sys, 100 * GB, 15 * GB).level, 'amber');
check('disk line: 95 % used is red', C.diskLine(sys, 100 * GB, 5 * GB).level, 'red');
check('disk line: 84.9 % used is normal', C.diskLine(sys, 1000 * GB, 151 * GB).level, 'normal');
check('disk line: under 1 GB gives no line', C.diskLine(sys, 512 * 1024 ** 2, 1), null);
check('disk line: unknown size gives no line', C.diskLine(sys, undefined, 0), null);
check('sizes: small, large and terabytes',
    [C.formatSize(4.34 * GB), C.formatSize(36.4 * GB), C.formatSize(999 * GB),
        C.formatSize(1863 * GB), C.formatSize(20 * 1024 * GB)],
    ['4.3 GB', '36 GB', '999 GB', '1.8 TB', '20 TB']);

// --- Temperatures: CPU and GPU, on one line ------------------------------
const t = (n, label) => ({n, label});
// The dev disk on the ThinkPad: AMD CPU and GPU; NVMe, ACPI and ThinkPad sensors left out.
const thinkpad = [
    {id: 'hwmon2', name: 'acpitz', temps: [t(1, null), t(2, null)]},
    {id: 'hwmon3', name: 'BAT0', temps: []},
    {id: 'hwmon4', name: 'nvme', temps: [t(1, 'Composite'), t(2, 'Sensor 1')]},
    {id: 'hwmon6', name: 'thinkpad', temps: [t(1, 'CPU'), t(2, 'GPU')]},
    {id: 'hwmon8', name: 'k10temp', temps: [t(1, 'Tctl')]},
    {id: 'hwmon12', name: 'amdgpu', temps: [t(1, 'edge')]},
];
check('ThinkPad: CPU Tctl and GPU edge only',
    C.pickSensors(thinkpad),
    [{name: 'CPU', chip: 'hwmon8', n: 1, amber: 85, red: 95},
        {name: 'GPU', chip: 'hwmon12', n: 1, amber: 85, red: 95}]);

// An AMD desktop with two Radeon GPUs.
const desktop = [
    {id: 'hwmon0', name: 'nvme', temps: [t(1, 'Composite')]},
    {id: 'hwmon2', name: 'amdgpu', temps: [t(1, 'junction'), t(2, 'edge'), t(3, 'mem')]},
    {id: 'hwmon3', name: 'k10temp', temps: [t(1, 'Tccd1'), t(2, 'Tctl')]},
    {id: 'hwmon4', name: 'amdgpu', temps: [t(1, 'edge')]},
];
check('AMD desktop: Tctl over Tccd1, edge over junction, two GPUs numbered',
    C.pickSensors(desktop).map(s => `${s.name}:${s.chip}/${s.n}`),
    ['CPU:hwmon3/2', 'GPU 1:hwmon2/2', 'GPU 2:hwmon4/1']);

// An Intel laptop: coretemp package; i915 without sensors gives no GPU.
const intel = [
    {id: 'hwmon1', name: 'coretemp', temps: [t(2, 'Core 0'), t(1, 'Package id 0')]},
    {id: 'hwmon2', name: 'i915', temps: []},
    {id: 'hwmon3', name: 'drivetemp', temps: [t(1, null)]},
];
check('Intel laptop: package temperature; GPU only from the power file',
    C.pickSensors(intel).map(s => `${s.name}:${s.chip ?? 'power'}/${s.n ?? ''}`), ['CPU:hwmon1/1', 'GPU:power/']);

check('NVIDIA driver (no GPU hwmon): GPU from the power file',
    C.pickSensors([{id: 'hwmon0', name: 'nvme', temps: [t(1, 'Composite')]}]),
    [{name: 'GPU', power: true, amber: 85, red: 95}]);
check('NVIDIA temperature: read from a fresh power file only',
    [C.powerTemp(C.parsePower('time=998\ngpu_w=30\ngpu_c=47'), 1000),
        C.powerTemp(C.parsePower('time=900\ngpu_c=47'), 1000),
        C.powerTemp(C.parsePower('time=998\ngpu_w=0'), 1000), C.powerTemp(null, 1000)],
    [47, undefined, undefined, undefined]);

const cpu = {name: 'CPU', amber: 85, red: 95};
check('readings: rounded, normal/amber/red',
    [C.tempReading(cpu, 52.4), C.tempReading(cpu, 85).level, C.tempReading(cpu, 95.2).level],
    [{name: 'CPU', text: '52 °C', level: 'normal'}, 'amber', 'red']);
check('readings: unreadable values give nothing',
    [C.tempReading(cpu, NaN), C.tempReading(cpu, undefined), C.tempReading(cpu, -273)], [null, null, null]);

// --- Power (spec 012) ---
const NOW = 1000;
const P = (s) => C.parsePower(`time=${NOW - 2}\n${s}`);
check('power file parsed: numbers, kind, unknown keys ignored',
    C.parsePower('time=998\nkind=laptop\ncpu_w=3.5\ngpu_w=0.0\ngpu_c=44\nbattery_w=11.4\nfoo=bar\n'),
    {time: 998, kind: 'laptop', cpu: 3.5, gpu: 0, gpuTemp: 44, battery: 11.4});
check('desktop: estimate = (cpu + gpu) / 0.88 + 25, parts measured',
    C.powerReading(P('kind=desktop\ncpu_w=12.4\ngpu_w=23.5'), NOW),
    {name: 'Power', text: '≈ 66 W', parts: 'CPU 12 W · GPU 24 W'});
check('laptop on mains: cpu + 4, small values with one decimal',
    C.powerReading(P('kind=laptop\ncpu_w=3.5'), NOW),
    {name: 'Power', text: '≈ 7.5 W', parts: 'CPU 3.5 W'});
check('laptop on battery: measured total, no ≈, marked battery',
    C.powerReading(P('kind=laptop\ncpu_w=3.5\nbattery_w=11.4'), NOW),
    {name: 'Power', text: '11 W', parts: 'CPU 3.5 W · battery'});
check('battery only, no other sensor',
    C.powerReading(P('kind=laptop\nbattery_w=8.25'), NOW),
    {name: 'Power', text: '8.3 W', parts: 'battery'});
check('sleeping NVIDIA GPU shows as 0 W',
    C.powerReading(P('kind=laptop\ncpu_w=5\ngpu_w=0'), NOW).parts, 'CPU 5.0 W · GPU 0 W');
check('no sensors, no file, old file or bad text: no row',
    [C.powerReading(P('kind=desktop'), NOW), C.powerReading(null, NOW),
        C.powerReading(C.parsePower('time=900\nkind=desktop\ncpu_w=10'), NOW),
        C.powerReading(C.parsePower('garbage'), NOW)],
    [null, null, null, null]);

// --- Updates (version and when the PC last updated) ------------------------
// Local calendar days; 2026-12-11 14:00 local time is "now".
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime() / 1000;
const NOWU = at(2026, 12, 11, 14);
check('updated earlier today, even just after midnight',
    [C.updateLine('2026.12.11.1', at(2026, 12, 11, 0), NOWU)],
    [{text: 'Beslintu 2026.12.11.1 · updated today', level: 'normal'}]);
check('yesterday late evening is yesterday, not today',
    C.updateLine('2026.12.10.7', at(2026, 12, 10, 23), NOWU).text, 'Beslintu 2026.12.10.7 · updated yesterday');
check('a few days ago', C.updateLine('1', at(2026, 12, 6), NOWU),
    {text: 'Beslintu 1 · updated 5 days ago', level: 'normal'});
check('two weeks without updates: amber', C.updateLine('1', at(2026, 11, 27), NOWU).level, 'amber');
check('a month without updates: red, says so plainly', C.updateLine('1', at(2026, 11, 10), NOWU),
    {text: 'Beslintu 1 · not updated for 31 days', level: 'red'});
check('no update time known: the version alone', C.updateLine('1', null, NOWU),
    {text: 'Beslintu 1', level: 'normal'});
check('a clock set back (update "in the future"): today', C.updateLine('1', at(2026, 12, 12), NOWU).text,
    'Beslintu 1 · updated today');
check('no version (not Beslintu): no line', C.updateLine(null, NOWU, NOWU), null);
check('the newer of the two update stamps counts', C.lastUpdate([at(2026, 12, 1), null, at(2026, 12, 9)]),
    at(2026, 12, 9));
check('no stamps: unknown', C.lastUpdate([null, null]), null);

if (failed) {
    print(`${failed} failed`);
    system.exit(1);
}
