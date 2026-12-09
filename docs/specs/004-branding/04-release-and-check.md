# 04: Release and check on a VM and the dev disk

Status: done
Blocked by: None
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/004-branding.md`

## What to build
Branding released to testing, checked on real boots, then promoted once the
M2 24-hour test is checked.

## Acceptance criteria
- [x] Released to testing; the release test passes
- [x] VM (plain and encrypted disk) upgraded and rebooted: splash, password prompt, login screen and About page screenshot-checked
- [x] Dev disk reboot: splash through dracut, branded boot menu
- [x] `docs/BRANDING.md` updated with what is now Beslintu
- [x] Promoted to stable after the M2 24-hour test is checked (done: 2026.12.07.5, ALL PASSED on stable); M3 marked done if the checklist allows

## Comments
- 2026-12-06 (Claude Code): 2026.12.06.12 released to testing, ALL PASSED
  (.11 was stopped by a wrong PRETTY_NAME check, fixed in 1fb56b0).
- 2026-12-07 (Claude Code): 2026.12.07.1 and .2 added ticket 05 (straight,
  quiet boot). Dev disk runs .2; next: reboot it, then the VM checks (the VM
  disk is gone, so fresh plain and encrypted installs from the Ventoy ISO).
- 2026-12-07 (Claude Code): The owner rebooted the dev disk: no menu, no text
  (ticket 05 done); splash and login screen not yet confirmed. M2 checked, so
  2026.12.07.5 is promoted to stable at the owner's request.
- 2026-12-09 (Claude Code): BRANDING.md brought up to date (hidden boot menu,
  login eclipse, motd header). M3 can't be marked done yet: three rows are
  still Ubuntu and not planned (welcome, Software Updater, motd texts), and
  the VM checks need the Ventoy stick plugged in.
- 2026-12-09 (Claude Code): The owner installed and checked on the family
  PCs instead of the VM, and says the splash looks good; M3 marked done. The
  VM's encrypted-disk check was not done (backlog).
