# 04: Ally Control Center with its Performance page

Status: done
Blocked by: None
Milestone: M14
Goals: G10, G2

## What
A GTK4/libadwaita app in GJS, "Ally Control Center", with a sidebar of pages; this ticket builds Performance: Manual on/off, power limit sliders for battery and plugged in (within the driver's range), a fan curve with draggable points, CPU boost, GPU memory with "after restart" and a Restart button. It reads the status file and calls the helper. Shown in Show Apps only where the package is installed; a `--toggle` option opens it or closes it when in front.

## Done when
- [x] A headless scenario opens the app on a fake status, changes the limit and checks the helper call; `--toggle` closes it when in front.

## Comments
- 2026-12-14: Done. tests/headless-shell/run ally-app PASS: the fake status shown, Right x3 on the battery slider calls `limit battery 18` (once) and the page shows 18; --toggle closes it in front, opens it closed, and brings it forward behind a game and when minimized. Found: Wayland refuses the app raising itself even with a shell launch token (only "wants attention"), so --toggle asks the handheld extension over D-Bus (decision 0059); ticket 05's shortcut can simply run `ally-control-center --toggle`. GPU memory 0 is shown as Auto: confirm the driver's values on the Ally (ticket 06).
