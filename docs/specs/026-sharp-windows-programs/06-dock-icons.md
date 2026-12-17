# 06: Dock icons for Windows programs in Wayland mode

Status: ready-for-agent
Blocked by: None
Milestone: M5
Goals: G5

**What to build:** GNOME doesn't take window icons over Wayland (Wine can send them through xdg_toplevel_icon; Mutter doesn't offer it), so it finds a Windows program's icon only through a desktop entry whose StartupWMClass is the exe name. run-windows writes a hidden entry (NoDisplay) with the exe's own icon for every program it starts that has no entry yet; the same for Heroic's installed games.

- [ ] A program run by double-click shows its own icon in the dock (test + owner)
- [ ] A Heroic game shows its own icon in the dock
- [ ] Hidden entries of removed programs are cleaned up like the visible ones

## Comments
