# 03: windows-prefs: DPI from the scale, fonts

Status: done
Blocked by: None
Milestone: M5
Goals: G5

**What to build:** windows-prefs sets LogPixels to GNOME's scale × 96 when Proton runs in Wayland mode, Ubuntu Sans window fonts at 9 points, the "MS Shell Dlg" substitutes, the "Segoe UI" replacements and subpixel smoothing; keeps its fix for values Wine wraps over several lines.

- [x] Tests: DPI at 100/125/200 %, fonts, wrapped values replaced whole
- [x] An existing prefix is updated once, a user's own changes after that are kept

## Comments
