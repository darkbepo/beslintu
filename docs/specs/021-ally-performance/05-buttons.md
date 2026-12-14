# 05: The Armoury Crate and Command Center buttons

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-14 19:23
Milestone: M14
Goals: G10, G6

## What
The Armoury Crate button runs Ally Control Center's toggle; the Command Center button opens Quick Settings. If the buttons send unclear codes under Linux 7.0, a hwdb file maps them to two unused keys; a gschema override binds those keys for every user (rebindable in GNOME Settings → Keyboard). Nothing happens on the lock and login screens.

## Done when
- [ ] A headless scenario presses the two keys and checks the app and Quick Settings open, and that nothing opens on the lock screen.
- [ ] The button codes are confirmed on the Ally (ticket 06 if not before).

## Comments
- 2026-12-14: Codes read on the Ally (Linux 7.0, N-KEY Device via usbhid): Command Center = KEY_F16 (186, scancode 0xff3100a6), Armoury Crate = KEY_PROG1 (148, 0xff310038) = XF86Launch1; both back paddles = KEY_F15 (185, 0xff3100a5), the same code. Clean, unused keys: no hwdb needed.
