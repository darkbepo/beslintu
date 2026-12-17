# 05: Docs, acceptance and release

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-17 21:05
Milestone: M5
Goals: G5, G1

**What to build:** DESIGN and DECISIONS, how to rebuild for a new Proton, acceptance checks for the pinned Proton, overlay and settings; one release to testing and stable; owner checks.

- [ ] Acceptance tests pass on testing and stable
- [x] Owner: a game fullscreen and back; an Epic game from Heroic; a 32-bit program's menus

## Comments
- 2026-12-17: 2026.12.17.8 on testing, all container checks passed (the first try, .7, failed only the offline check, which still expected Proton to ask GitHub). On manly-nvme the helper put both fixed drivers into GE-Proton11-19. Owner: Hell is Other Demons from Heroic runs through the fixed Wayland driver (no X11 driver loaded), fullscreen, keys and sound fine; 64- and 32-bit Notepad menus, Alt and AltGr fine.
