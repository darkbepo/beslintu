# 05: The Armoury Crate and Command Center buttons

Status: ready-for-agent
Blocked by: 04
Milestone: M14
Goals: G10, G6

## What
The Armoury Crate button runs Ally Control Center's toggle; the Command Center button opens Quick Settings. If the buttons send unclear codes under Linux 7.0, a hwdb file maps them to two unused keys; a gschema override binds those keys for every user (rebindable in GNOME Settings → Keyboard). Nothing happens on the lock and login screens.

## Done when
- [ ] A headless scenario presses the two keys and checks the app and Quick Settings open, and that nothing opens on the lock screen.
- [ ] The button codes are confirmed on the Ally (ticket 06 if not before).

## Comments
