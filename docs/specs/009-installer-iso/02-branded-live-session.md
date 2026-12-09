# 02: Branded boot menu, splash and live desktop

Status: done
Blocked by: None
Milestone: M4
Goals: G3

Spec: `docs/specs/009-installer-iso.md`

## What to build
The ISO's GRUB menu says "Install Beslintu" (default, short timeout) and
"Install Beslintu (safe graphics)"; the live initrd boots with the Beslintu
Plymouth theme; the live desktop shows the Beslintu wallpaper. Checked by
`tests/iso-check` and VM screenshots. BRANDING.md's installer row updated.

## Acceptance criteria
- [x] Boot menu titles say Beslintu
- [x] Live boot splash is Beslintu's (VM screenshot)
- [x] Live desktop wallpaper is Beslintu's (VM screenshot)
- [x] BRANDING.md: installer row updated, installer screens n/a

## Comments
- 2026-12-09: VM (Secure Boot) shows the Beslintu splash and the live desktop with the Beslintu wallpaper, dark theme and red accent; the installer app itself stays Ubuntu's. The boot menu is checked by `tests/iso-check` (menu file on the ISO equals `iso/grub.cfg`).
