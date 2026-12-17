# 03: windows-prefs: DPI from the scale, fonts

Status: ready-for-agent
Blocked by: None
Milestone: M5
Goals: G5

**What to build:** windows-prefs sets LogPixels to GNOME's scale × 96 when Proton runs in Wayland mode, Ubuntu Sans window fonts at 9 points, the "MS Shell Dlg" substitutes, the "Segoe UI" replacements and subpixel smoothing; keeps its fix for values Wine wraps over several lines.

- [ ] Tests: DPI at 100/125/200 %, fonts, wrapped values replaced whole
- [ ] An existing prefix is updated once, a user's own changes after that are kept

## Comments
