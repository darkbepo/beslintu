# 04: Self-cleaning disks

Status: done
Blocked by: None
Milestone: M6
Goals: G6, G2

Spec: `docs/specs/011-everyday-ready.md`

## What to build
GNOME defaults remove trash and temporary files older than 30 days; apt
autocleans weekly. A daily root timer in `beslintu-base` frees space when the
root file system has under 10% or 5 GB free (apt cache, journal to 100 MB,
old crash reports, unused snap revisions, Beslintu's download cache) and
notifies logged-in users in plain words if it's still under 5%. It never
touches home folders. Check that unattended-upgrades removes old kernels and
that GNOME's disk-health warning works for this NVMe disk (fallback:
smartmontools with a Beslintu notification).

## Acceptance criteria
- [x] Container test: GNOME trash/temp defaults read back; apt autoclean set
- [x] Container test: the cleaner on a small, nearly full file system cleans the listed caches, leaves home folders alone, notifies only when still full, does nothing when there's space
- [x] Old kernels removed automatically (unattended-upgrades setting checked)
- [x] Disk-health warning checked on this laptop (or fallback built)

## Comments
- 2026-12-10: GNOME's disk-health notifier (gsd-disk-utility-notify) only
  reads ATA SMART, so it misses NVMe. disk-care reads udisks' NVMe
  SmartCriticalWarning instead (no smartmontools); checked on this laptop:
  the SK hynix NVMe reports none, the USB disk has no NVMe interface and is
  skipped. Warning threshold changed to "under 5% and under 10 GB" so a big
  disk doesn't warn with plenty left (spec updated).
- Old kernels: unattended-upgrades' Remove-Unused-Kernel-Packages is on by
  default; the test checks nothing turns it off.
