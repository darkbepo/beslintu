# 02: Branded boot menu, splash and live desktop

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-09 10:17
Milestone: M4
Goals: G3

Spec: `docs/specs/009-installer-iso.md`

## What to build
The ISO's GRUB menu says "Install Beslintu" (default, short timeout) and
"Install Beslintu (safe graphics)"; the live initrd boots with the Beslintu
Plymouth theme; the live desktop shows the Beslintu wallpaper. Checked by
`tests/iso-check` and VM screenshots. BRANDING.md's installer row updated.

## Acceptance criteria
- [ ] Boot menu titles say Beslintu
- [ ] Live boot splash is Beslintu's (VM screenshot)
- [ ] Live desktop wallpaper is Beslintu's (VM screenshot)
- [ ] BRANDING.md: installer row updated, installer screens n/a

## Comments
