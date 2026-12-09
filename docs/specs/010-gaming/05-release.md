# 05: Release and real-PC checks

Status: ready-for-agent
Blocked by: 02, 03, 04
Milestone: M5
Goals: G5, G1, G2

Spec: `docs/specs/010-gaming.md`

## What to build
Release `beslintu-games` to testing, update the dev disk, and have the owner
check real play. Then promote to stable, rebuild the ISO and redeploy the
download site. M5 is done when the checks pass on stable.

## Acceptance criteria
- [ ] Released to testing (ALL PASSED) and installed on the dev disk
- [ ] Owner on this laptop (AMD): a free Windows game on Steam, a free Epic or GOG game in Heroic, and a free DRM-free Windows installer (e.g. from itch.io) by double-click, then again from the app menu
- [ ] Owner on the family PC with NVIDIA: the same three, using the NVIDIA card
- [ ] The portable disk still boots and logs in on an AMD or Intel PC afterwards
- [ ] Promoted to stable; ISO rebuilt and site redeployed; M5 `- Status: done`
