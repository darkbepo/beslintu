# 05: Game controllers

Status: ready-for-agent
Blocked by: None
Milestone: M6
Goals: G6, G5

Spec: `docs/specs/011-everyday-ready.md`

## What to build
Check, then close gaps: PlayStation (DualShock 4, DualSense), Xbox (wired,
Bluetooth), Nintendo (Switch Pro, Joy-Con) and third-party controllers
(8BitDo, Xbox- and Switch-compatible) work wired and over Bluetooth in
Steam, Heroic and double-clicked games. Linux's drivers and Steam's udev
rules (from `steam-launcher`) cover most of it; `beslintu-games` adds what's
missing (udev rules, Bluetooth settings).

## Acceptance criteria
- [ ] Container test: the kernel modules for each family are in Ubuntu's kernel; the udev rules give the logged-in user access to controller hidraw devices
- [ ] Owner checklist: each controller the family has, wired and Bluetooth, in Steam and in a double-clicked game
- [ ] Gaps found are fixed or listed in BACKLOG
