# 05: beslintu-portable

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-05 23:22
Milestone: M1
Goals: G2

Spec: `docs/specs/001-update-pipeline.md`

## What to build
`beslintu-portable` carries everything specific to running from a USB disk:
generic dracut initramfs, GRUB menu (visible, safe-graphics and Ventoy entries
that look up UUIDs at GRUB-update time), removable-media EFI path kept in sync
after shim/GRUB updates, hibernation off, USB autosuspend off, TRIM and the
`none` scheduler on known USB-NVMe bridges.

## Acceptance criteria
- [ ] All portable files ship in `beslintu-portable`; none in base
- [ ] Initramfs and GRUB rebuilt on install, upgrade and removal; skipped in containers
- [ ] GRUB entries generated from live UUIDs, Ventoy entry only when a Ventoy partition exists
- [ ] Container test: files present after install, gone after purge
- [ ] fstab untouched

## Comments
