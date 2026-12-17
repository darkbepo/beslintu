# 026: Sharp Windows programs (Proton in Wayland mode)

Status: in-progress
Blocked by: None
Milestone: M5
Goals: G5

## Problem

At a fractional scale (125% on the owner's laptop) every Windows program is
blurry. Proton draws through Xwayland, which with native scaling draws X11
programs at 200% and GNOME then shrinks them to 125%. Proton's own Wayland
driver (`PROTON_ENABLE_WAYLAND=1`) draws at the real scale and is sharp, but
as shipped it is worse than X11 in three ways, all found and fixed in a test
build of GE-Proton11-19's `winewayland.so`:

1. **Menus close at once when clicked.** When a menu grabs input, GNOME moves
   keyboard focus to it; the driver took that as the program losing focus and
   closed the menu. Fix: keyboard focus moving inside a program's own menu
   chain keeps the program focused.
2. **Alt+letter doesn't open menus.** The driver's keyboard table treated Alt
   as AltGr, so Alt+F gave no letter. Fix: only Ctrl+Alt is AltGr, as on
   Windows. AltGr characters (@ £ $ { } on a Danish keyboard) still work.
3. **Text is grey and soft.** Without X, Wine takes its text smoothing from
   fontconfig, which says greyscale; GNOME draws subpixel text. Fix: a small
   fontconfig file, given only to Proton, asking for subpixel RGB with slight
   hinting, like GNOME.

Also: Wine's default 8-point Tahoma is a bitmap font at that size; the window
fonts become Ubuntu Sans at 9 points (Windows 10/11's size) at the real DPI.

The fixed driver only fits the exact Proton build it was compiled from.

## Decisions

- **Proton is pinned** (owner, 2026-12-17). Beslintu installs the GE-Proton
  version its driver fix was built for, not the newest. A newer Proton comes
  with a Beslintu release, after the fix is rebuilt for it.
- The fix source (a patch) and a build script live in the repo; the built
  `winewayland.so` ships in `beslintu-games`, with the Proton tag and the
  original file's sha256 it replaces. The daily helper puts it over the
  original after unpacking, keeps the original beside it, and never overlays a
  file whose checksum doesn't match.
- Wayland mode is turned on in Proton's `user_settings.py`
  (`PROTON_ENABLE_WAYLAND=1`, `FONTCONFIG_FILE`), written by the helper next to
  the overlay, so run-windows, Heroic and Steam (when Beslintu-Proton is picked)
  all get it. Only when the fix is in place; otherwise no file, X11 as today.
- A program's own environment wins over `user_settings.py`, so
  `PROTON_ENABLE_WAYLAND=0` (Heroic game settings, or a run-windows list) is
  the per-program fallback to X11.
- windows-prefs sets the Windows prefix's DPI to GNOME's scale × 96 (120 at
  125%) instead of Xft.dpi, plus the Ubuntu Sans window fonts, "MS Shell Dlg"
  substitutes and "Segoe UI" replacements, and its fix for values Wine wraps
  over several lines.
- Both drivers are rebuilt: Proton ships a 64-bit and a separate 32-bit
  `winewayland.so` (32-bit programs use the latter), each with its checksum.
- The patch is offered upstream (Wine/GE) so pinning can end some day.
- **Rebuild watch on the dev PC** (owner, 2026-12-17). A GNOME top-bar
  indicator on the dev disk only (in `beslintu-portable`, like the SSH card)
  checks GE-Proton's releases every 6 hours against the pinned tag. No dot: up to
  date. Amber: 3 or more GE releases behind. Red: a newer release changes
  Wine's Wayland driver (`dlls/winewayland.drv`, compared through GE's wine
  submodule) or moves to a new Proton/Wine base. Clicking shows the pinned and
  newest tags, why the dot is lit, and each newer release's notes with a link.

## Acceptance

- [x] Menus open by click and by Alt+letter; AltGr characters type (owner, test build)
- [x] Text as sharp as GNOME's next to it (owner, test build)
- [x] SuperTux: picture, sound, keys, mouse (owner, test build)
- [x] A game goes fullscreen and back
- [x] An Epic game started from Heroic runs in Wayland mode
- [x] Fresh install and an existing install both end with the pinned Proton,
      the fixed driver and `user_settings.py`; acceptance tests check it
- [x] A Proton whose driver checksum doesn't match gets no overlay and no
      Wayland settings (tested)
- [x] windows-prefs: DPI from the scale, fonts, wrapped values (tested)
- [x] The 32-bit driver carries the same fix (a 32-bit program's menus work)
- [x] The rebuild watch shows on manly-nvme and lights for a test pin that is
      behind
- [ ] Windows programs show their own icon in the dock, not a gear
- [x] Docs: DESIGN, DECISIONS, how to rebuild the fix for a new Proton

## Risks and open questions

- GNOME has no Wayland window icons: a program started by another Windows
  program, with no entry of its own, still shows a gear (ticket 06).

- A program set back to X11 shares the prefix's 120 DPI and looks small at
  125%. Acceptable for an escape hatch; revisit if many programs need it.
- Proton updates now need a rebuild and a Beslintu release (G1 unaffected:
  they still arrive as normal updates).
- Steam games run with Beslintu-Proton also get Wayland mode; Steam's own
  Proton versions are untouched.

## Comments
