# 05: Release and real-PC checks

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-17 09:45
Milestone: M5
Goals: G5, G1, G2

Spec: `docs/specs/010-gaming.md`

## What to build
Release `beslintu-games` to testing, update the dev disk, and have the owner
check real play. Then promote to stable, rebuild the ISO and redeploy the
download site. M5 is done when the checks pass on stable.

## Acceptance criteria
- [ ] Released to testing (ALL PASSED) and installed on the dev disk (released as 2026.12.09.5; dev disk not updated yet)
- [ ] Owner on this laptop (AMD): a free Windows game on Steam, a free Epic or GOG game in Heroic, and a free DRM-free Windows installer (e.g. from itch.io) by double-click, then again from the app menu
- [ ] Owner on the family PC with NVIDIA: the same three, using the NVIDIA card
- [ ] The portable disk still boots and logs in on an AMD or Intel PC afterwards
- [ ] Promoted to stable; ISO rebuilt and site redeployed; M5 `- Status: done`

## Comments
- 2026-12-09 (Claude Code): Ready to release. What to watch on the first real runs: Steam asks to update itself on first start (normal). The first double-click shows "Getting Windows games ready" and takes a few minutes (umu downloads its runtime). If it says "Windows games aren't ready yet", the vendor-apps timer hasn't fetched Proton yet: `sudo systemctl start beslintu-vendor-apps` and `journalctl -u beslintu-vendor-apps`. A failed start leaves details in `~/Games/Windows/beslintu-run.log`.
- 2026-12-09 (Claude Code): Released to testing as 2026.12.09.5, ALL PASSED, including the upgrade from 2026.12.09.3 with the real key.
- 2026-12-10 (Claude Code): Dev disk updated to 2026.12.09.5: beslintu-games came with the update, the helper installed Steam, Heroic, umu-launcher and `libnvidia-gl-620:i386` (the disk has the NVIDIA driver), and `.exe` opens with the runner. Proton was refused: its archive's top folder is `GE-Proton11-17-x86_64`, not the tag (the fake release in the test used the tag). Fixed; needs a new release.
