# 06: Dock icons for Windows programs in Wayland mode

Status: in-progress
Claimed by: Claude Code · manly-nvme · 2026-12-17 21:40
Blocked by: None
Milestone: M5
Goals: G5

**What to build:** GNOME doesn't take window icons over Wayland (Wine can send them through xdg_toplevel_icon; Mutter doesn't offer it), so it finds a Windows program's icon only through a desktop entry whose StartupWMClass is the exe name. run-windows writes a hidden entry (NoDisplay) with the program's own icon for every Windows program found in the prefix and Heroic's game folders, for Wine's own programs (Notepad, regedit...) with theme icons, and for each program before it starts; then touches applications/ so GNOME notices (it doesn't watch subfolders). A window already open keeps the app it got. A program without an icon of its own takes a matching .ico from its folder (SuperTux).

- [ ] A program run by double-click shows its own icon in the dock (test done; owner)
- [x] Wine's Notepad shows a text editor icon, not a gear (checked on manly-nvme)
- [x] A Heroic game shows its own icon in the dock (owner, 2026.12.17.12)
- [x] Hidden entries of removed programs are cleaned up like the visible ones

## Comments
- 2026-12-17 (Claude Code): Owner on this laptop (2026.12.17.12): a Heroic game started fine and showed its own icon in the dock. Waiting for the double-clicked program check.
