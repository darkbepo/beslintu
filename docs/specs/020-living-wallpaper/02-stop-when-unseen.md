# 02: It stops when nobody can see it, and slows down on battery

Status: done
Blocked by: None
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
- [x] gjs tests for `mode()`: maximized on one of two screens stops only that
      screen; full-screen, overview, locked, blanked stop; battery is slow;
      power saver stops; off or another wallpaper stops.
- [x] Headless shell test: opening a maximized window, the overview or the
      lock screen stops all redraws of the layer; closing it starts them again.
- [x] ~~A full-screen game on the NVIDIA desktop PC: no frames drawn by the
      extension (checked once by hand).~~ Moved to ticket 07, which measures
      on that PC anyway.

## Comments
- 2026-12-13: Done. `motion.js` has `shows()` (layer or not), `mode()` per
  screen, `screenModes()`, `rate()` (10/5/0), `eventRate()` (for ticket 04),
  `coveredScreens()` and `advance()` (each screen's clock, at most 250 ms per
  step, so a pause never jumps); 75 gjs tests. The extension coalesces Shell
  signals (windows, workspaces, overview, screen shield, session mode) and
  D-Bus properties (UPower OnBattery, PowerProfiles ActiveProfile, Mutter
  PowerSaveMode) into one idle check. Headless `run wallpaper`: a real GTK
  window maximized stops it (no timer, nothing moves), back to normal size it
  carries on without a jump; the overview and the lock screen stop it too.
  On this laptop all three D-Bus sources answer (mains, balanced, screen on);
  battery and power saver themselves are covered by the gjs tests only.
