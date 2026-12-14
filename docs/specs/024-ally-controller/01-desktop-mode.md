# 01: Controller helper: desktop mode by the table

Status: done
Blocked by: None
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
- [x] Fake-controller tests: every row of the table, the dead zone, the
      speed curve, scrolling, nothing sent in game mode, held keys and
      buttons let go when the mode changes, grab taken and released.
- [x] The mode rule (`auto`/`desktop`/`game` with or without a game in
      front) tested.
- [x] The pad pick: the fixed 045e:028e device chosen, a removable one left
      alone.
- [x] Container test: schema, autostart entry and Depends installed; the
      helper exits at once on a non-Ally.

## Comments
- 2026-12-15: the container part runs with the next release (scripts/release runs it). A smoke test on this PC with a fake pad through uinput: virtual device made, pad grabbed in desktop mode, 352 units in 0.3 s at a full push, timer stops, grab let go in game mode.
