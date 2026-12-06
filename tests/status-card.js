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

// --- Temperatures ----------------------------------------------------------
const P = '/sys/devices/pci0000:00';
check('sysfs links resolve and hwmon folders map to their device',
    [C.resolveLink('/sys/class/hwmon', `../../devices/pci0000:00/0000:00:02.4/0000:02:00.0/nvme/nvme0/hwmon4`),
        C.hwmonDevice(`${P}/0000:02:00.0/nvme/nvme0/hwmon4`),
        C.hwmonDevice(`${P}/0000:00:18.3/hwmon/hwmon8`)],
    [`${P}/0000:00:02.4/0000:02:00.0/nvme/nvme0/hwmon4`, `${P}/0000:02:00.0/nvme/nvme0`,
        `${P}/0000:00:18.3`]);

const t = (n, label, max = null, crit = null) => ({n, label, max, crit});
// The dev disk on the ThinkPad: AMD CPU and GPU, internal NVMe, / on a USB disk.
const thinkpad = [
    {id: 'hwmon2', name: 'acpitz', device: `${P}/LNXTHERM`, temps: [t(1, null), t(2, null)]},
    {id: 'hwmon3', name: 'BAT0', device: `${P}/PNP0C0A`, temps: []},
    {id: 'hwmon4', name: 'nvme', device: `${P}/0000:02:00.0/nvme/nvme0`,
        temps: [t(1, 'Composite', 85.85, 86.85), t(2, 'Sensor 1', 65261.85), t(3, 'Sensor 2')]},
    {id: 'hwmon6', name: 'thinkpad', device: `${P}/thinkpad_hwmon`, temps: [t(1, 'CPU'), t(2, 'GPU')]},
    {id: 'hwmon8', name: 'k10temp', device: `${P}/0000:00:18.3`, temps: [t(1, 'Tctl')]},
    {id: 'hwmon12', name: 'amdgpu', device: `${P}/0000:74:00.0`, temps: [t(1, 'edge')]},
];
check('ThinkPad: CPU Tctl, GPU edge, internal NVMe with its own limits (/ is on USB)',
    C.pickSensors(thinkpad, `${P}/0000:75:00.3/usb7/7-1/host0/target0:0:0/0:0:0:0/block/sda/sda4`),
    [{name: 'CPU', chip: 'hwmon8', n: 1, amber: 85, red: 95},
        {name: 'GPU', chip: 'hwmon12', n: 1, amber: 85, red: 95},
        {name: 'Disk', chip: 'hwmon4', n: 1, amber: 85.85, red: 86.85}]);

// An AMD desktop with two NVMe drives, / on the second; two Radeon GPUs.
const desktop = [
    {id: 'hwmon0', name: 'nvme', device: `${P}/0000:01:00.0/nvme/nvme0`, temps: [t(1, 'Composite', 84.85, 89.85)]},
    {id: 'hwmon1', name: 'nvme', device: `${P}/0000:05:00.0/nvme/nvme1`, temps: [t(1, 'Composite')]},
    {id: 'hwmon2', name: 'amdgpu', device: `${P}/0000:03:00.0`, temps: [t(1, 'junction'), t(2, 'edge'), t(3, 'mem')]},
    {id: 'hwmon3', name: 'k10temp', device: `${P}/0000:00:18.3`, temps: [t(1, 'Tccd1'), t(2, 'Tctl')]},
    {id: 'hwmon4', name: 'amdgpu', device: `${P}/0000:0e:00.0`, temps: [t(1, 'edge')]},
];
check('AMD desktop: Tctl over Tccd1, two GPUs numbered, the NVMe holding / with default limits',
    C.pickSensors(desktop, `${P}/0000:05:00.0/nvme/nvme1/nvme1n1/nvme1n1p2`).map(s => `${s.name}:${s.chip}/${s.n}:${s.amber}-${s.red}`),
    ['CPU:hwmon3/2:85-95', 'GPU 1:hwmon2/2:85-95', 'GPU 2:hwmon4/1:85-95', 'Disk:hwmon1/1:70-80']);

// An Intel laptop: coretemp package, i915 without sensors, SATA disk via drivetemp.
const intel = [
    {id: 'hwmon1', name: 'coretemp', device: `${P}/coretemp.0`,
        temps: [t(1, 'Package id 0', 100, 100), t(2, 'Core 0', 100, 100)]},
    {id: 'hwmon2', name: 'i915', device: `${P}/0000:00:02.0`, temps: []},
    {id: 'hwmon3', name: 'drivetemp', device: `${P}/ata1/host0/target0:0:0/0:0:0:0`, temps: [t(1, null, 60, 70)]},
];
check('Intel laptop: package temperature, no GPU line, SATA disk with its limits',
    C.pickSensors(intel, `${P}/ata1/host0/target0:0:0/0:0:0:0/block/sda/sda2`).map(s => `${s.name}:${s.chip}/${s.n}:${s.amber}-${s.red}`),
    ['CPU:hwmon1/1:85-95', 'Disk:hwmon3/1:60-70']);

check('VM: no sensors, no lines', C.pickSensors([], null), []);
check('unknown root disk: the first disk sensor', C.pickSensors(desktop, null).at(-1).chip, 'hwmon0');

const cpu = {name: 'CPU', amber: 85, red: 95};
check('temperature lines: rounded, normal/amber/red',
    [C.tempLine(cpu, 52.4), C.tempLine(cpu, 85).level, C.tempLine(cpu, 95.2).level],
    [{name: 'CPU', text: '52 °C', level: 'normal'}, 'amber', 'red']);
check('temperature lines: unreadable values give no line',
    [C.tempLine(cpu, NaN), C.tempLine(cpu, undefined), C.tempLine(cpu, -273)], [null, null, null]);

if (failed) {
    print(`${failed} failed`);
    system.exit(1);
}
