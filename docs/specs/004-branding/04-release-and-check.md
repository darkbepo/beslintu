# 04: Release and check on a VM and the dev disk

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-06 23:57
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/004-branding.md`

## What to build
Branding released to testing, checked on real boots, then promoted once the
M2 24-hour test is checked.

## Acceptance criteria
- [x] Released to testing; the release test passes
- [ ] VM (plain and encrypted disk) upgraded and rebooted: splash, password prompt, login screen and About page screenshot-checked
- [ ] Dev disk reboot: splash through dracut, branded boot menu
- [ ] `docs/BRANDING.md` updated with what is now Beslintu
- [ ] Promoted to stable after the M2 24-hour test is checked; M3 marked done if the checklist allows

## Comments
- 2026-12-06 (Claude Code): 2026.12.06.12 released to testing, ALL PASSED
  (.11 was stopped by a wrong PRETTY_NAME check, fixed in 1fb56b0).
