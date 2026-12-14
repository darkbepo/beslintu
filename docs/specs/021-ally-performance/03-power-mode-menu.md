# 03: Manual and Settings… in the Power Mode menu

Status: done
Blocked by: None
Milestone: M14
Goals: G10, G2

## What
A Beslintu Shell extension, on by default where the package is installed, adds Manual and Settings… to GNOME's own Power Mode menu. Manual calls `handheld manual on`, is marked while on, and the panel's power-mode icon becomes a gauge; choosing a GNOME mode calls `manual off`. Settings… opens Ally Control Center.

## Done when
- [x] A headless Shell scenario checks the two items, the helper calls, the mark and the icon, with a fake helper.

## Comments
- 2026-12-14: Done. tests/headless-shell/run handheld PASS (Manual on: checked, subtitle Manual, speedometer in the top bar; Balanced and a mode set elsewhere leave it; Settings… runs the app; disabled, GNOME's toggle is back). tests/handheld-menu.js checks menu.js; the container test checks the files, gjs test and look-setup. Seen on the Ally in ticket 06.
