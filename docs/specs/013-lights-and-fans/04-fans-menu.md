# 04: Fans menu in Quick Settings

Status: ready-for-agent
Blocked by: 03
Milestone: M8
Goals: G8

## What
GNOME Shell extension (GNOME 50) in `beslintu-hardware`: a Quick Settings
menu **Fans** showing the active mode, switching Quiet / Balanced /
Performance with one click through `beslintu-fans`, and "Control case fans
too…" only when `needs_driver` and not `driver_installed`. Hidden when
`ready` is false. On by default for every user (look login script pattern).

## Acceptance criteria
- [ ] Menu state logic tested with gjs
- [ ] Headless shell: menu shows three modes and switching calls the helper (fake helper)
- [ ] On by default; turned off stays off

## Comments
