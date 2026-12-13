# 02: It stops when nobody can see it, and slows down on battery

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-13 21:48
Milestone: M15
Goals: G2, G3

## What
`mode()` gets every input from the spec: per screen, whether a maximized or
full-screen window on its active workspace hides the desktop; the overview;
the lock screen and a blanked screen; on battery (UPower); the power profile
(power-profiles-daemon). Result per screen: `stopped`, `slow` (battery: 5 fps,
events at half the rate) or `full` (10 fps). While stopped there are no
timers at all. Signals are read asynchronously; the layer resumes from where
it is, without a jump.

## Done when
- [ ] gjs tests for `mode()`: maximized on one of two screens stops only that
      screen; full-screen, overview, locked, blanked stop; battery is slow;
      power saver stops; off or another wallpaper stops.
- [ ] Headless shell test: opening a maximized window, the overview or the
      lock screen stops all redraws of the layer; closing it starts them again.
- [ ] A full-screen game on the NVIDIA desktop PC: no frames drawn by the
      extension (checked once by hand).

## Comments
