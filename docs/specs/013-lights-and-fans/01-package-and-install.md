# 01: beslintu-hardware package, CoolerControl repo, desktop-only install

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-11 00:14
Milestone: M8
Goals: G8, G2

## What
New package `beslintu-hardware` (Depends: openrgb), recommended by
`beslintu-desktop`. Ships CoolerControl's apt source and key for the first
install only (as beslintu-games does for Steam) plus an automatic-updates
origin; a `vendor-apps.d` step installs `coolercontrol` once. The
`vendor-apps` helper installs `beslintu-hardware` once on machines without a
battery; a user's removal is respected. Purge removes Beslintu's files and
CoolerControl's source.

## Acceptance criteria
- [ ] Container: installs non-interactively; CoolerControl installed from its signed repo; apt update verifies it
- [ ] Desktop (no battery) gets it once; fake laptop (battery) doesn't
- [ ] User's removal stays removed; purge leaves no Beslintu files
- [ ] Automatic updates take CoolerControl

## Comments
