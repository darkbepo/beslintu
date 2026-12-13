# 017: Windows shortcuts, Files actions and a clean wallpaper

Status: done
Blocked by: None
Milestone: M12
Goals: G6, G3, G2

## Problem Statement
People who come from Windows press Super+E, Ctrl+Shift+Esc, Super+Shift+S and
Super+I and nothing happens. In Files they can't copy a file's path, open a
system folder with admin rights or shrink a photo before sending it. And the
desktop wallpaper that ships with Beslintu says "MANLY MANLISON".

## Solution
- **Shortcuts** (defaults, so a user's own changes win):
  | Keys | Opens |
  |---|---|
  | Super+E | Files (home folder) |
  | Ctrl+Shift+Esc | Resources (Task Manager) |
  | Super+Shift+S | GNOME's screenshot tool; Print keeps working |
  | Super+I | Settings (the bottom bar's hide toggle gives it up) |
- **Files right-click**, in English and Danish:
  - "Copy path" / "Kopiér sti": on files and folders, one path per line.
  - "Open as administrator" / "Åbn som administrator": on folders only;
    asks for the admin password, then a Files window with full rights.
  - "Make picture smaller" / "Gør billedet mindre": on JPEG, PNG and WebP;
    saves a copy at most 1920 pixels wide next to it, `name (smaller).jpg`
    (PNG stays PNG); the original is never touched; a picture already that
    small is copied unchanged and said so in a notification.
- **Wallpaper**: the default desktop picture becomes the eclipse without the
  name (the picture the lock screen already uses), in the packages and in the
  installer ISO's live session. A wallpaper someone picked stays.

## Implementation Decisions
- Shortcuts and wallpaper go in `beslintu-look`'s schema override.
- Files actions are one nautilus-python extension in `beslintu-look`
  (python3-nautilus is already there through Universal Edit and GSConnect;
  `beslintu-look` recommends it). The resizer uses GdkPixbuf, no new packages.
  Admin folders use GNOME's own `admin://` (gvfs), no extra package.

## Out of Scope
Clipboard history (spec 018), new wallpaper art, Windows' other shortcuts.

## Testing Decisions
- Container test: the defaults read back through gsettings, the extension
  file and its translations installed, the old picture no longer the default.
- The resizer run on its own against test pictures (sizes, names, PNG kept,
  small picture, unreadable file).
- Headless GNOME Shell: each shortcut opens its window.
- Files menu shown on this laptop with a screenshot.

## Acceptance
- [x] The four shortcuts open what the table says.
- [x] The three Files actions work in English and Danish.
- [x] New installs and the ISO's live session show the wallpaper without a name.
- [x] Container tests pass on testing and stable.

## Comments
- 2026-12-13: Approved by the owner.
- 2026-12-13: Done in 2026.12.13.2 (testing and stable). Container checks read the shortcut defaults and the Task Manager key back; the Files menus (English and Danish) and Make picture smaller were clicked in a headless GNOME session; the ISO (6.5 GB, checked by tests/iso-check) is live on beslintu.polisi.dk with the clean wallpaper.
