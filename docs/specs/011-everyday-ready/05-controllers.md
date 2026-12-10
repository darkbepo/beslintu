# 05: Game controllers

Status: done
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
- [x] Container test: the kernel modules for each family are in Ubuntu's kernel; the udev rules give the logged-in user access to controller hidraw devices
- [ ] Owner, after the release: checklist below: each controller the family has, wired and Bluetooth, in Steam and in a double-clicked game
- [x] Gaps found are fixed or listed in BACKLOG

## Comments
- 2026-12-10: Checked on Ubuntu 26.04: the kernel has hid-playstation,
  hid-sony, xpad, hid-microsoft, hid-nintendo and hid-steam, and
  steam-launcher's `60-steam-input.rules` give the logged-in user the raw
  devices (PlayStation, Nintendo incl. Joy-Con, 8BitDo, PDP, Hori, Valve) and
  uinput; Xbox and PowerA pads use the Xbox driver's ordinary input devices,
  open to the user through systemd's own joystick rule. Nothing to add.
  BlueZ has no drop-in folder for its main settings, so no Bluetooth change
  (it would mean editing Ubuntu's own file). Joy-Con pairs: Steam joins them;
  outside Steam each Joy-Con is its own pad (joycond isn't in Ubuntu).
- Owner checklist (each controller you have; tick what works):
  - [ ] PlayStation (DualShock 4 / DualSense): USB, then Bluetooth (hold
    PS + Share until it flashes, pick it in Settings > Bluetooth)
  - [ ] Xbox (One / Series): USB, then Bluetooth (hold the pair button on top)
  - [ ] Nintendo Switch Pro / Joy-Con: Bluetooth (hold the sync button)
  - [ ] Third-party (8BitDo or other)
  - each in a Steam game, and in a double-clicked Windows game
- Kernel modules were checked on this laptop's Ubuntu kernel (modinfo), not
  in the container (it has no kernel); the udev rules are checked in the
  container.
