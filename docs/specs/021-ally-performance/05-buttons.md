# 05: The Armoury Crate and Command Center buttons

Status: done
Blocked by: None
Milestone: M14
Goals: G10, G6

## What
The Armoury Crate button runs Ally Control Center's toggle; the Command Center button opens Quick Settings. If the buttons send unclear codes under Linux 7.0, a hwdb file maps them to two unused keys; a gschema override binds those keys for every user (rebindable in GNOME Settings → Keyboard). Nothing happens on the lock and login screens.

## Done when
- [x] A headless scenario presses the two keys and checks the app and Quick Settings open, and that nothing opens on the lock screen.
- [x] The button codes are confirmed on the Ally (ticket 06 if not before).

## Comments
- 2026-12-14: Codes read on the Ally (Linux 7.0, N-KEY Device via usbhid): Command Center = KEY_F16 (186, scancode 0xff3100a6), Armoury Crate = KEY_PROG1 (148, 0xff310038) = XF86Launch1; both back paddles = KEY_F15 (185, 0xff3100a5), the same code. Clean, unused keys: no hwdb needed.
- 2026-12-14: Done. tests/headless-shell/run buttons PASS: Armoury Crate opens the app (focused) and closes it; Command Center opens and closes Quick Settings; locked, neither does anything. The keymap calls KEY_F16 XF86Launch7, not F16 (first try with F16 did nothing). A custom shortcut can't come from a gschema override, so look-setup adds it once (decision 0060).
