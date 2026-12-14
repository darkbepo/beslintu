# 01: Controller helper: desktop mode by the table

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-15 00:22
Milestone: M14
Goals: G6, G10

## What
The controller helper (handheld package, started at login on a ROG Ally
only): finds the Ally's own pad (the fixed 045e:028e USB device, not a
removable pad), grabs it in desktop mode and drives a virtual mouse and
keyboard by the spec's table; in game mode it lets go and sends nothing.
Reads `controller-mode` from a new handheld settings schema; until ticket 02
there is no game flag, so `auto` means desktop. Follows the pad across
unplug, replug and sleep. `python3-evdev` added to beslintu-handheld.

## Acceptance criteria
- [ ] Fake-controller tests: every row of the table, the dead zone, the
      speed curve, scrolling, nothing sent in game mode, held keys and
      buttons let go when the mode changes, grab taken and released.
- [ ] The mode rule (`auto`/`desktop`/`game` with or without a game in
      front) tested.
- [ ] The pad pick: the fixed 045e:028e device chosen, a removable one left
      alone.
- [ ] Container test: schema, autostart entry and Depends installed; the
      helper exits at once on a non-Ally.
