# 03: Fan modes Quiet / Balanced / Performance through CoolerControl

Status: in-progress
Blocked by: 01
Claimed by: Claude Code · manly-nvme · 2026-12-11 08:57
Milestone: M8
Goals: G8, G2

## What
A root helper `beslintu-fans` with `status` (JSON: mode, ready,
needs_driver, driver_installed) and `set quiet|balanced|performance`. It
creates the three modes in CoolerControl through its local API (curves are
data in one place), assigns a mode's curve to every CPU and case fan and to
no GPU fan, applies Quiet on first start, and keeps the user's choice. A
polkit rule lets the active local user run `set` without a password.

## Acceptance criteria
- [x] Curves and fan selection tested as pure logic
- [ ] Modes created and switched against a running coolercontrold (container or desktop)
- [x] GPU fan never assigned; Quiet applied on first start
- [ ] Live: modes audibly differ on the owner's desktop; Quiet keeps the CPU under 85 °C under load

## Comments
