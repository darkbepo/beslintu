# 01: The corona turns on the desktop

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-13 21:38
Milestone: M15
Goals: G3, G2

## What
The first visible slice, end to end. A script, run once with its outputs
committed like `make-login-eclipse`, makes the pictures from the lock image:
the sky with the bright stars lifted out, the star sprites and their
positions, the corona sprite with its soft fade baked in, and the hills'
ridge line. A new extension in `beslintu-look` puts a layer above each
monitor's background and below DING and the cards, lined up with GNOME's
"zoom" background, showing the sky and the corona. The two copies of the
rays turn (60°/min and -36°/min) and the corona breathes, at 10 fps. It runs
only on the eclipse wallpaper, only in the user session, and any error
removes the layer. On by default, added once per user by the look login
script. A pure module holds `mode()` for "on, eclipse wallpaper" only, for now.

## Done when
- [ ] The still desktop looks the same as today's wallpaper (screenshot diff
      at t=0 is within JPEG noise), on 16:9, 16:10 and 21:9 screens.
- [ ] Headless shell test `run wallpaper`: frames change over 2 s; the black
      disc's pixels stay black; with another wallpaper there is no layer; no
      JS errors.
- [ ] gjs tests for `mode()` (on/off, eclipse/other wallpaper).
- [ ] Turned off by the user, it stays off after the login script runs again
      (container test).

## Comments
