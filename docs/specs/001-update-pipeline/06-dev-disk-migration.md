# 06: Move the dev disk onto Beslintu

Status: done
Blocked by: None
Milestone: M1
Goals: G1, G2

Spec: `docs/specs/001-update-pipeline.md`

## What to build
The dev disk becomes a real Beslintu machine on `resolute-testing`: a one-off
migration backs up the files the old scripts wrote and installs the packages
without conffile prompts. The owner checks it still works, a test change
arrives through Software Updater, and the old scripts are deleted.

## Acceptance criteria
- [x] Migration step documented; run once by the owner with sudo; backups kept
- [x] Every file the old scripts wrote is now owned by a Beslintu package
- [x] Manual checks pass: boot menu, zram, TRIM, `CanHibernate=na`, initramfs drivers, signed NVIDIA module
- [x] The disk boots on a second machine
- [x] A trivial test release to testing arrives through Software Updater
- [x] Old scripts deleted (history in git); README updated
- [x] M1 marked done in `docs/MILESTONES.md`

## Comments
- 2026-12-06: Migrated with `scripts/migrate-dev-disk` (backups in
  /root/beslintu-migration-20261205-233857). The first run hung (apt stopped
  by the terminal) and the rerun showed the bootstrap couldn't run twice; both
  fixed and tested (2026.12.05.6). After reboot: zram0 zstd prio 100, TRIM,
  `[none]` scheduler, `usbcore.autosuspend=-1`, journal 200M, Brave default,
  NVIDIA module Canonical-signed (this laptop is AMD-only, so it isn't loaded).
  CanHibernate is "no" (blocked by the package) rather than "na"; both mean
  no hibernation. 2026.12.05.7 arrived through Software Updater (alongside
  Ubuntu's NVIDIA 615 -> 620 move, which needs "Partial Upgrade"). Not package-
  owned by design: fstab (noatime) and /etc/modprobe.d/nvidia-portable.conf
  (NVIDIA is per machine). Left: boot the disk on a second machine, then M1 done.
- 2026-12-06: The dev disk now also runs on the laptop (it ran on the desktop PC
  before), so it boots on a second machine. M1 done.
