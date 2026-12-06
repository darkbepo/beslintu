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

if (failed) {
    print(`${failed} failed`);
    system.exit(1);
}
