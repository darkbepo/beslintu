# 015: Easy to find apps

Status: done
Blocked by: None
Milestone: M10
Goals: G6, G1, G2

## Problem Statement
Show Apps is full of names that don't say what the app does ("Resources",
"LibreOffice Impress", "Characters") and of technical tools a family member
never opens.

## Solution
Clearer names, a "System Tools" folder for the technical ones, and the apps
nobody opens hidden. The owner approved these lists on 2026-12-12.

- **Renamed, main page** (English / Danish where different): Writer (Word),
  Calc (Excel), Impress (PowerPoint), Draw (Diagrams / Diagrammer), PDF Viewer /
  PDF-læser, Scanner, Emoji & Symbols / Emojier og symboler, Task Manager /
  Jobliste, AnyDesk (Remote Help / Fjernhjælp), Parsec (Remote Gaming /
  Fjernspil), Heroic (Epic & GOG / Epic og GOG); on desktops Lights (OpenRGB) /
  Lys (OpenRGB) and Fans (CoolerControl) / Blæsere (CoolerControl).
- **System Tools / Systemværktøjer folder**: What's Using Disk Space / Hvad
  fylder på disken, Disks & USB Drives / Diske og USB-drev, BIOS & Firmware
  Updates / BIOS- og firmwareopdatering, NVIDIA Graphics / NVIDIA-grafik,
  System Logs / Systemlogge, and unchanged Security Center, Passwords and
  Keys, Fonts. It replaces GNOME's System and Utilities folders.
- **Hidden**: LibreOffice's start screen, LibreOffice Math, Advanced Network
  Configuration, Language Support (Settings still opens it), Sysprof, Help.

## Implementation Decisions
- `app-names` (root, in `beslintu-look`) writes changed copies of the menu
  entries into `/usr/share/ubuntu/applications`, which Ubuntu's session reads
  before `/usr/share/applications` and the snaps' folder. The originals are
  never touched. Same file names, so pinned apps, default apps and windows
  keep matching; a `mimeinfo.cache` beside them keeps file types.
- It runs at install, by a dpkg trigger when any package changes
  `/usr/share/applications`, and by a systemd path unit when a snap changes
  its entries. A copy goes when its original does. Removing the package
  removes the copies.
- The old name goes into `Keywords`, so searching for it still works.
- `look-setup` sets the folder once per user; later changes are the user's.

## Testing Decisions
`tests/app-names.py` runs the real script on made-up folders and reads the
result back through GIO (names, Danish, search, default app, hidden).
`tests/acceptance.sh` checks install, trigger, folder and purge.

## Acceptance
- [x] Names, folder and hidden apps as listed, in English and Danish.
- [x] Old names still find the app; file types open as before.
- [x] Follows package and snap updates; gone after removal.
- [x] Released to testing and stable, installed on this laptop.

## Comments
- 2026-12-12: GNOME cut the longer names off ("AnyDesk (…"). Owner asked for
  full names: the `full-names` extension wraps them.
