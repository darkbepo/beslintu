# 02: Lights: OpenRGB without root, DDR4 RAM, profile at login and resume

Status: in-progress
Blocked by: 01
Claimed by: Claude Code · manly-nvme · 2026-12-11 08:57
Milestone: M8
Goals: G8

## What
`i2c-dev` loaded at boot only when the RAM's settings chip is DDR4
(`ee1004`), never on DDR5 (`spd5118`); never `acpi_enforce_resources=lax`.
At login and after resume, OpenRGB's profile named "Beslintu" is applied if
it exists (nothing otherwise, nothing changed on first install).

## Acceptance criteria
- [x] DDR4/DDR5 decision tested with fake sysfs trees
- [x] Profile applied at login and after resume, only when it exists (tested with a fake openrgb)
- [ ] Live: OpenRGB finds RGB Fusion 2 and the Trident Z RAM on the owner's desktop

## Comments
