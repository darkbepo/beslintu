# 01: beslintu-hardware package, CoolerControl repo, desktop-only install

Status: done
Blocked by: None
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
- [x] Container: installs non-interactively; CoolerControl installed from its signed repo; apt update verifies it
- [x] Desktop (no battery) gets it once; fake laptop (battery) doesn't
- [x] User's removal stays removed; purge leaves no Beslintu files
- [x] Automatic updates take CoolerControl

## Comments
