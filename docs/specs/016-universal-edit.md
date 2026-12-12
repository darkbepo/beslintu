# 016: Universal Edit opens your files

Status: done
Blocked by: None
Milestone: M11
Goals: G6, G1, G2

## Problem Statement
Pictures, video, music, PDFs and text each open in a different app, and some
types (MP4, MP3, HEIC, Markdown) have no default at all. The owner's own app,
Universal Edit, shows and edits nearly all of them.

## Solution
Every Beslintu PC gets Universal Edit, and double-clicked files open in its
viewer. Its Edit button opens its own editors. No outside editors are added
(ArtCraft and the GIMP/Kdenlive set were looked at and dropped, 2026-12-12).

| Files | Open in | Edit |
|---|---|---|
| Pictures, SVG | Universal Edit | its image and vector editors |
| Video, music | Universal Edit | its video and audio editors |
| PDF | Universal Edit | none (it can convert them) |
| Text, code, subtitles, CSV | Universal Edit | its code, subtitle and data editors |
| 3D models | Universal Edit | view and measure |
| Word, Excel, PowerPoint | LibreOffice, as now | LibreOffice |
| Web pages, zip, .exe | as now | as now |

## What was checked (1.2.2, 2026-12-12)
- Its full test suite passed on GitHub's Ubuntu runner for the release.
- The packaged app's self-test on this laptop (Ubuntu 26.04) passed for all
  eight editors that save files. One check failed, RAR/encrypted archives:
  `bsdtar` (`libarchive-tools`) is not installed here.
- The font editor does not exist yet. There is no PDF editor.
- The apt repository in its README answers 404: its release workflow skips it
  because `APT_SIGNING_KEY` is not set.
- First start took 1.4 to 2.2 s offscreen (rough). 244 MB download, 1.2 GB
  installed.

## Implementation Decisions
- `vendor-apps` installs the `.deb` from the newest GitHub release and keeps it
  current, like Discord. It checks the SHA-256 GitHub lists and the package
  name, and never reinstalls it after the user removes it.
- It needs 4 GB free before the first install; otherwise it logs and retries.
- Testing PCs only until the owner says otherwise: the first install happens
  only where the testing channel is set; once installed it stays current anywhere. Opening it to all is one line.
- `libarchive-tools` comes along by itself: the package recommends it.
- Defaults are system-wide, in `/etc/xdg/ubuntu-mimeapps.list`, listing only
  the types above. A user's own choice still wins, and with the app gone the
  old apps take over again by themselves.
- The app's first-start question is turned off system-wide: its "Yes" would
  also take Word, Excel and web files.
- Speed and bugs are fixed in the Universal Edit repository, with its own
  ticket and release, not patched here.

## Out of Scope
Toolbench, clipboard history, shortcuts and the Files actions (own specs),
Danish in Universal Edit, the font editor, a smaller package.

## Testing Decisions
Seams: the `vendor-apps` script run against a fake release server in
`tests/acceptance.sh`, and the defaults read back through GIO.
- Install, update, up to date, offline, wrong checksum, too little space,
  removed by the user, stable channel (nothing happens).
- Each type in the table resolves to the right app, with and without
  Universal Edit, and with a user's own choice.
- By hand on this laptop: open one file of each kind and press Edit.

## Acceptance
- [x] Installed and kept current on testing; nothing on stable PCs.
- [x] Files open as in the table; a user's own choice is kept.
- [x] No question on first start.
- [x] Removing it brings the old apps back.
- [x] Opening a photo, a PDF and a text file timed on this laptop, and what is
      slow or broken listed as tickets in Universal Edit.

## Comments
- 2026-12-12: Approved by the owner.
- 2026-12-13: Released to testing as 2026.12.12.7. One file of each kind opened
  in a hidden GNOME session on this laptop, no question asked, and Edit opened
  the right editor. Window after 0.6 to 1.1 s; 0.3 to 0.5 s when the app is
  already open. Removing the app was tested with stand-in apps, not by
  uninstalling it here.
- 2026-12-13: Open: 3D files show no model, because the app's bundled
  `libstdc++` keeps Ubuntu 26.04's graphics driver from loading. Universal Edit
  spec 016, ticket 01. This spec closes when that is released.
- 2026-12-13: Fixed in Universal Edit 1.2.3 (its own C++ library left out, so the
  system's graphics driver loads). Installed here by the update timer; a 3D file
  shows in the viewer and editor, self-test OK. Family PCs: not yet, owner decides.
