# 04: Self-cleaning disks

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-10 00:45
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
- [ ] Container test: GNOME trash/temp defaults read back; apt autoclean set
- [ ] Container test: the cleaner on a small, nearly full file system cleans the listed caches, leaves home folders alone, notifies only when still full, does nothing when there's space
- [ ] Old kernels removed automatically (unattended-upgrades setting checked)
- [ ] Disk-health warning checked on this laptop (or fallback built)
