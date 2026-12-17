# 02: Pin Proton, overlay the driver, Wayland settings

Status: ready-for-agent
Blocked by: 01
Milestone: M5
Goals: G5, G2

**What to build:** the daily helper's `games_proton` installs the tag in the manifest instead of the newest, overlays both drivers when the originals' checksums match (keeping `.orig`), and writes `user_settings.py` (PROTON_ENABLE_WAYLAND=1, FONTCONFIG_FILE) and the fontconfig file into that Proton. No match: no overlay, no settings.

- [ ] Fresh install and an existing newer/older Proton both end on the pinned tag with the fix
- [ ] Checksum mismatch leaves Proton untouched and logs why (test)
- [ ] Running again changes nothing (test)

## Comments
