# 02: Switch to game mode when a game is in front

Status: ready-for-agent
Blocked by: 01
Milestone: M14
Goals: G6, G10

## What
The handheld GNOME extension watches the focused window and tells the
helper over the session bus whether a game is in front: Steam and
`steam_app_*`, Proton, Wine and umu windows, or any fullscreen window. In
`auto` the helper follows it.

## Acceptance criteria
- [ ] gjs tests of the game-window rule (class, app id, fullscreen).
- [ ] Helper test: the flag over the bus switches the mode in `auto` only.
