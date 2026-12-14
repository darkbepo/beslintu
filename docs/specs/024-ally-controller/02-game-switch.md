# 02: Switch to game mode when a game is in front

Status: done
Blocked by: None
Milestone: M14
Goals: G6, G10

## What
The handheld GNOME extension watches the focused window and tells the
helper over the session bus whether a game is in front: Steam and
`steam_app_*`, Proton, Wine and umu windows, or any fullscreen window. In
`auto` the helper follows it.

## Acceptance criteria
- [x] gjs tests of the game-window rule (class, app id, fullscreen).
- [x] Helper test: the flag over the bus switches the mode in `auto` only.

## Comments
- 2026-12-15: headless shell scenario `controller`: the real extension and helper on a fake Ally pad; a plain window is desktop, fullscreen is game, back is desktop, controller-mode game overrides. The game rule rests on the extension's object (GameInFront and GameInFrontChanged on the shell's bus).
