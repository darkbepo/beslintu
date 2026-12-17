# 028: Disc images open like a disc

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-18 00:09
Milestone: M5
Goals: G5, G2

## Problem Statement
Older PC games often come as disc images: an `.iso`, or a `.bin` with a
`.cue` beside it. On Beslintu a double-clicked `.iso` is mounted by GNOME's
Disk Image Mounter but nothing opens, a `.cue` opens in a text editor, and a
`.bin` opens nothing at all. Installers that check for their disc in a CD
drive may not find it in Windows (Wine) either. On Windows you double-click
the image and the disc opens.

## Solution
Double-clicking an `.iso` or a `.cue` opens the disc in Files, as if a CD had
been put in. The user double-clicks `Setup.exe` there, which Beslintu's
Windows runner starts already (spec 010). In Windows the disc is a CD drive.
Ejecting it in Files takes it away.

## User Stories
1. As a family member, I double-click a game's `.cue` file; a moment later its
   disc opens in Files and shows in the sidebar like a CD.
2. As a family member, I double-click an `.iso`; it opens the same way.
3. As a family member, I double-click `Setup.exe` on the disc and the
   installer runs; it finds its disc in a CD drive.
4. As a family member, I eject the disc in Files when I'm done and nothing is
   left behind.
5. As a family member, if an image can't be opened I get one plain
   notification saying so, not silence.

## Implementation Decisions
- New `/usr/lib/beslintu/open-disc FILE` in `beslintu-games`, the default app
  for `application/x-cue`, `application/x-cd-image` and
  `application/x-iso9660-image` (a hidden entry and `mimeapps.list`, as
  `run-windows` is).
- `.iso`: mounted read-only as a loop device through udisks
  (`udisksctl loop-setup -r`, then `mount`), the way Disk Image Mounter does
  it, so polkit lets the logged-in user do it without a password and Files
  can eject it. Then the mount opens in Files.
- `.cue`: parsed for its first data track's file and mode. The file name is
  matched without regard to case (images made on Windows often say
  `GAME.BIN` for `game.bin`). Supported modes: `MODE1/2048` (already an ISO),
  `MODE1/2352` and `MODE2/2352` (raw sectors: the 2048 data bytes are taken
  from each). A raw track is written as an `.iso` to
  `~/.cache/beslintu/discs/` (named by the image's path, size and time, so
  opening it again reuses it), then mounted as above.
- Cache cleanup: each run removes cached `.iso` files that no loop device uses.
  Only one copy per image ever exists.
- Opening an image that is already mounted just opens its folder again.
- CD drive in Windows: Wine's own mount manager already maps mounted volumes to
  drive letters (seen on this laptop: `d:` is the Ventoy stick). The ticket
  checks that a mounted image arrives as a CD drive; if Wine makes it a hard
  disk, `run-windows` marks image mounts as `cdrom` in the prefix before
  starting a program.
- Errors (no data track, unknown mode, the `.bin` missing, mount refused) give
  one notification; details in `~/.cache/beslintu/discs/open-disc.log`.

## Testing Decisions
- tests/open-disc.py (unit, no udisks): `.cue` parsing (quotes, case of the
  file name, several tracks, audio before data), raw-to-ISO conversion of
  built sectors for both raw modes, cache naming and reuse, cleanup that keeps
  in-use files, and the udisks steps with `udisksctl` faked through an env
  override.
- tests/acceptance.sh: the package installs `open-disc`, its entry, and the
  defaults for the three types.
- Real check on this laptop: a `.cue`/`.bin` made from a legitimate installer
  (SuperTux's `.msi` on a disc built with `xorriso`, written as raw 2352-byte
  sectors) and an `.iso` both open by double-click, the installer starts from
  the disc and sees a CD drive, eject leaves no cached file.

## Out of Scope
- CD audio tracks (music in some old games): only the data track is used.
- `.mdf/.mds`, `.nrg`, `.ccd/.img`, `.chd` (backlog if they turn up).
- Copy protection that checks the physical disc (SecuROM, SafeDisc): Wine
  can't satisfy those with any image.
- Asking to run `autorun.inf`'s program: the disc opens in Files and the user
  picks.

## Further Notes
- Asked for by the owner on 2026-12-18 after a `.bin/.cue` game couldn't be
  opened.

## Comments
