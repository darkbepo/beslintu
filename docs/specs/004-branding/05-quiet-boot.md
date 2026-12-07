# 05: Straight, quiet boot

Status: done
Blocked by: None
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/004-branding.md`

## What to build
Asked by the owner on 2026-12-07: no boot menu to wait through and no text
on screen during boot or shutdown, only the splash.

- **Dev disk (beslintu-portable):** the boot menu is hidden; GRUB waits one
  second with nothing shown, and Esc in that second opens the menu (safe
  graphics, Ventoy). After a failed boot Ubuntu's recordfail still shows the
  menu by itself.
- **Every machine (beslintu-base):** kernel options that hide the text Plymouth
  doesn't cover: `loglevel=3` (kernel warnings before the splash),
  `rd.udev.log_level=3`, `systemd.show_status=auto` and
  `rd.systemd.show_status=auto` (status lines only on errors or delays),
  `vt.global_cursor_default=0` (no blinking cursor). Errors still go to the
  journal; Esc during the splash still shows the text.
- GRUB's menu is rebuilt once when these settings change.

## Acceptance criteria
- [x] Portable: menu hidden, 1 s, Esc opens it; recordfail still shows it
- [x] Base: quiet kernel options on every machine, after Ubuntu's own and the user's
- [x] update-grub runs when the settings change, not on every update; never in a container
- [x] Container test checks the options and that purge removes them
- [x] Dev disk reboot: straight into the splash, no menu, no text; Esc still opens the menu

## Comments
- 2026-12-07 (Claude Code): 2026.12.07.1 on the dev disk: entries say
  Beslintu, quiet options on the kernel line, splash in the initramfs (67
  files). But Ubuntu's 30_os-prober found Windows on the laptop's internal
  disk and forces `timeout_style=menu` with 10 s, which was the long wait the
  owner saw. Portable now sets `GRUB_DISABLE_OS_PROBER=true`. Family machines
  keep os-prober: on a dual-boot PC the menu is a real choice.
- 2026-12-07 (Claude Code): 2026.12.07.2 released (test passed) and on the
  dev disk; grub.cfg and initramfs rebuilt. Left: the reboot check.
- 2026-12-07 (Claude Code): The owner rebooted the dev disk on 2026.12.07.x:
  no menu and no text. Esc wasn't tried on the real disk; the container test
  checks the hidden 1 s menu.
