# 01: Status card with disk space

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-06 21:54
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/003-desktop-card.md`

## What to build
After login, every Beslintu machine shows the status card in the top-left of
the desktop with one line per real disk: a bar and "36 GB free of 187 GB",
amber at 85 % used, red at 95 %. Windows cover it and clicks go through. It is
Beslintu's own extension in `beslintu-look`, on by default (also for users who
changed their extension list), and stays off once a user turns it off.

## Acceptance criteria
- [ ] Pure module decides which mounts are disks, their names, levels and text; gjs tests with fixture mount tables pass in the container test
- [ ] Extension `status-card@beslintu.github.io` draws the card on the desktop layer of the primary monitor, top-left of the work area, no input
- [ ] Disks refresh every 30 s and when mounts change; timers go away on disable
- [ ] `enabled-extensions` default includes it; `look-setup` adds it once to a user list that lacks it
- [ ] Container test: files installed, metadata lists shell 50, override and look-setup checks, purge removes the files

## Comments
