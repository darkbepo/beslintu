# Backlog

Newest at the top. Format: `- [source, YYYY-MM-DD] item`

- [spec 029, 2026-12-18] Test runs that use their own Windows prefix still write shortcuts into the owner's menu and desktop (run-windows' shortcut watcher). Let a test prefix opt out.
- [spec 029, 2026-12-18] Smart Install Maker paints its own white panels, so with dark Windows colours (decision 0076) its text is invisible; light colours fixed it. Also blurry at 125% (not DPI-aware). Decide per-program light colours / HIGHDPIAWARE.
- [Brave WebGPU, 2026-12-17] Check Brave's Vulkan flag (WebGPU, Jellyfin) on the family PC with NVIDIA's driver; if it works, drop the NVIDIA skip in `brave-webgpu` (decision 0075).
- [spec 020, 2026-12-13] Living wallpaper on the NVIDIA desktop PC: power on vs off (idle, 2 min) and a full-screen game with no frames drawn by it. Skipped in ticket 07.
- [crash, 2026-12-12] The dev disk (JMicron JMS583 USB enclosure, Samsung 960 EVO) stopped taking writes at 20:18 during a release test plus npm work in Minimap; the PC carried on from memory (the release still reached GitHub), then hung. Same cut-off pattern on 2026-12-10 22:12. No kernel message survives (nothing can be logged once the disk is gone). Candidates: UAS on this bridge (kept on by choice, 001/05), heat or power under heavy writes, cable or port.
- [ticket 004/03, 2026-12-09] Check the Beslintu disk-password prompt on a real boot of an encrypted install (never seen; M3 closed without it).
- [grill M2, 2026-12-06] Status reporting from clients (Beslintu version, last successful update) to somewhere the owner can see, without secrets on the machines.
- [ticket 03, 2026-12-05] Decide whether base should recommend vainfo/vulkan-tools/mesa-utils, as portable-optimize.sh did (kdump-tools: removed 2026-12-11).
- [grill, 2026-12-05] Upgrade path to Ubuntu 28.04 LTS once 28.04.1 is out (new suites, own milestone).
