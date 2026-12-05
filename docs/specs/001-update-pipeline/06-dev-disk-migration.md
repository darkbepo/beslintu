# 06: Move the dev disk onto Beslintu

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-05 23:30
Milestone: M1
Goals: G1, G2

Spec: `docs/specs/001-update-pipeline.md`

## What to build
The dev disk becomes a real Beslintu machine on `resolute-testing`: a one-off
migration backs up the files the old scripts wrote and installs the packages
without conffile prompts. The owner checks it still works, a test change
arrives through Software Updater, and the old scripts are deleted.

## Acceptance criteria
- [ ] Migration step documented; run once by the owner with sudo; backups kept
- [ ] Every file the old scripts wrote is now owned by a Beslintu package
- [ ] Manual checks pass: boot menu, zram, TRIM, `CanHibernate=na`, initramfs drivers, signed NVIDIA module
- [ ] The disk boots on a second machine
- [ ] A trivial test release to testing arrives through Software Updater
- [ ] Old scripts deleted (history in git); README updated
- [ ] M1 marked done in `docs/MILESTONES.md`

## Comments
