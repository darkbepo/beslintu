# 01: Driver fix: patch, build script, both drivers

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-17 20:05
Milestone: M5
Goals: G5

**What to build:** the menu, Alt and focus fix as a patch against GE-Proton's Wine (`packages/games/proton-fix/winewayland.patch`), a script that rebuilds both `winewayland.so` (x86_64 and i386) for a given GE tag in a podman ubuntu:26.04 container (`scripts/build-proton-fix`), and the built files with a manifest (tag, sha256 of each original and fixed file) in `packages/games/usr/lib/beslintu/games/proton-fix/`.

- [x] The patch applies to GE-Proton11-19's patched Wine and the script builds both drivers from a clean checkout
- [x] Exports match the originals; the fixed 64-bit driver behaves as in the owner's test
- [ ] Package build ships them untouched (no strip, no shlibdeps on them)

## Comments
- 2026-12-17: Built in podman (second run; the first needed `tools/make_specfiles` before configure). Both drivers have the originals' exports and libraries; the helper's overlay on a Proton copy started 64- and 32-bit Notepad in Wayland mode from user_settings.py alone; the owner checked menus, Alt and AltGr in both. Found: Wine's Notepad starts in the bitmap System font (7-8 pt at 120 DPI); windows-prefs now gives it Ubuntu Sans Mono 11 pt.
