# 05: Release and real-PC checks

Status: in-progress
Blocked by: None
Milestone: M5
Goals: G5, G1, G2

Spec: `docs/specs/010-gaming.md`

## What to build
Release `beslintu-games` to testing, update the dev disk, and have the owner
check real play. Then promote to stable, rebuild the ISO and redeploy the
download site. M5 is done when the checks pass on stable.

## Acceptance criteria
- [x] Released to testing (ALL PASSED) and installed on the dev disk (this laptop on 2026.12.17.12)
- [x] Owner on this laptop (AMD): a free Windows game on Steam, a free Epic or GOG game in Heroic, and a free DRM-free Windows installer (e.g. from itch.io) by double-click, then again from the app menu
- [ ] Owner on the family PC with NVIDIA: the same three, using the NVIDIA card
- [ ] The portable disk still boots and logs in on an AMD or Intel PC afterwards
- [ ] Promoted to stable; ISO rebuilt and site redeployed; M5 `- Status: done`

## Comments
- 2026-12-09 (Claude Code): Ready to release. What to watch on the first real runs: Steam asks to update itself on first start (normal). The first double-click shows "Getting Windows games ready" and takes a few minutes (umu downloads its runtime). If it says "Windows games aren't ready yet", the vendor-apps timer hasn't fetched Proton yet: `sudo systemctl start beslintu-vendor-apps` and `journalctl -u beslintu-vendor-apps`. A failed start leaves details in `~/Games/Windows/beslintu-run.log`.
- 2026-12-09 (Claude Code): Released to testing as 2026.12.09.5, ALL PASSED, including the upgrade from 2026.12.09.3 with the real key.
- 2026-12-10 (Claude Code): Dev disk updated to 2026.12.09.5: beslintu-games came with the update, the helper installed Steam, Heroic, umu-launcher and `libnvidia-gl-620:i386` (the disk has the NVIDIA driver), and `.exe` opens with the runner. Proton was refused: its archive's top folder is `GE-Proton11-17-x86_64`, not the tag (the fake release in the test used the tag). Fixed; needs a new release.
- 2026-12-17 (Claude Code): This laptop on 2026.12.17.1 (stable). Proton stayed in /usr after the update until vendor-apps ran (by hand, 09:58): the move now also happens in beslintu-games' postinst (f13074d, not released yet). Then Wine's notepad.exe opened by `gio open` (the double-click path) ran under GE-Proton11-19 from /var/lib in Steam's container, ~/Games/Windows made on first start, GameMode activated. Inside the container `libgamemodeauto` logs "dlopen failed - libgamemode.so" (harmless; the host side starts GameMode). Next: the owner's three real games.
- 2026-12-17 (Claude Code): Real runs on this laptop (owner remote, at work). Heroic: "Hell is other demons" (Epic) started from Heroic and reached its menu full screen, once Heroic had a runner; it had none ("Default Wine - Not Found": Heroic takes `wine` from PATH on first start), so no Heroic Windows game could start. Fixed for every PC in cc966f3 (decision 0069): Beslintu's Proton linked into /usr/share/steam/compatibilitytools.d and set as Heroic's runner at login when it has none. Double-click: SuperTux 0.7.0.1's .msi (GitHub; itch.io blocks automated visitors) opened its installer by `gio open`; installed (quietly, licence accepted by the owner), its app-menu entry made, and it started from that entry. Windows programs were half size on the 125 % screen (Xwayland draws at 200 %, Xft.dpi 192; Wine at 96): run-windows now sets LogPixels to Xft.dpi first (cc966f3). Steam: its first update failed once offline ("http error 0"), then finished; its progress window was tiny and behind other windows; the client itself is the right size. Waiting for the owner's Steam sign-in.
- 2026-12-17 (Claude Code): Steam: signed in, the client is the right size. Slash/Jump (free, Windows only) installed with Proton Experimental (Steam's own default) and started from Steam. Its window is 328x214 screen pixels, the size the game asks for: Windows draws it at that pixel size too, and a Steam prefix set to 192 DPI didn't change it, so it's the game, not Beslintu. Running games showed in the dock as a gear: Steam shortcuts and run-windows entries now carry StartupWMClass, and run-windows entries the .exe's icon (2027afe, decision 0070). Steam and Heroic prefixes still say 96 DPI (backlog).
- 2026-12-17 (Claude Code): This laptop updated from 2026.12.17.8 to 2026.12.17.12 (testing): the .exe binfmt entry and thumbnailer are in place. Next: owner checks dock icons (026/06) and the portable disk, then the NVIDIA PC.
