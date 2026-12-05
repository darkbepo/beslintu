# 05: beslintu-portable

Status: done
Blocked by: None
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
- [x] All portable files ship in `beslintu-portable`; none in base
- [x] Initramfs and GRUB rebuilt on install, upgrade and removal; skipped in containers
- [x] GRUB entries generated from live UUIDs, Ventoy entry only when a Ventoy partition exists
- [x] Container test: files present after install, gone after purge
- [x] fstab untouched

## Comments
- 2026-12-05: Done in 2026.12.05.5, published to testing; the live test passes.
  The GRUB logic lives in /usr/lib/beslintu/grub-entries; the /etc grub.d and
  default/grub.d files only act while the package is installed, so removing it
  (not just purging) restores Ubuntu's normal boot menu. The initramfs and GRUB
  are rebuilt only when their inputs change. UAS stays on for the JMicron
  bridge (owner's choice; an unused `usb-storage.quirks=152d:0583:u` attempt
  was found and reverted on the dev disk).
