# 02: The beslintu-handheld package

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-14 14:17
Milestone: M14
Goals: G10, G1, G2

## What
A `beslintu-handheld` package with the helper, a polkit rule letting the active local user run it without a password, and `handheld reapply` at boot, on charger plug/unplug (udev) and after sleep. `vendor-apps` installs it once, only when the firmware says ROG Ally. Removing it turns the firmware fan curve back on.

## Done when
- [ ] The container acceptance test checks the files, polkit rule and units, that it is not installed on a non-Ally, and that removal turns the firmware curve back on.

## Comments
- 2026-12-14: Built (2026.12.14.3 local build); the container test runs with the next release (needs the owner's GPG password).
