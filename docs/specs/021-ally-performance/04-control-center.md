# 04: Ally Control Center with its Performance page

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-14 14:25
Milestone: M14
Goals: G10, G2

## What
A GTK4/libadwaita app in GJS, "Ally Control Center", with a sidebar of pages; this ticket builds Performance: Manual on/off, power limit sliders for battery and plugged in (within the driver's range), a fan curve with draggable points, CPU boost, GPU memory with "after restart" and a Restart button. It reads the status file and calls the helper. Shown in Show Apps only where the package is installed; a `--toggle` option opens it or closes it when in front.

## Done when
- [ ] A headless scenario opens the app on a fake status, changes the limit and checks the helper call; `--toggle` closes it when in front.

## Comments
