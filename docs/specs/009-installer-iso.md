# 009: Beslintu installer ISO

Status: ready-for-agent
Blocked by: None
Milestone: M4
Goals: G4, G3

## Problem Statement
A family machine is installed today from the stock Ubuntu 26.04 ISO on the
Ventoy disk: pick the ISO, then pick `beslintu-main.yaml` in Ventoy's
auto-install menu. Everything up to the first boot says Ubuntu, the route
depends on Ventoy, and a machine that is offline during the install only
becomes Beslintu at a later boot. The branding checklist's last Ubuntu row is
the installer.

## Solution
`scripts/build-iso` repacks Ubuntu's official 26.04 desktop ISO into
`beslintu-26.04.x-amd64.iso` for family machines (stable channel):

- **Repack, not rebuild.** `xorriso` copies Ubuntu's ISO and replays its
  boot setup unchanged (`-boot_image any replay`), so the signed boot chain
  and Secure Boot keep working. Only files are added or replaced.
- **Answer file inside.** `autoinstall.yaml` at the ISO root (from today's
  `beslintu-main.yaml`): the installer asks for language, keyboard, network,
  disk and user, as now. No passwords stored.
- **Beslintu's own packages inside.** The current stable `beslintu-base`,
  `beslintu-look` and the repo keyring sit in `/beslintu/` on the ISO. The
  answer file installs them from there into the new system and writes the
  stable apt source, so the machine boots as Beslintu even offline.
  `beslintu-desktop` and the apps (Brave, AnyDesk and so on) need their own
  repos, so the existing first-boot service still adds them once online.
- **Branded live session.** The ISO's boot menu says "Install Beslintu" (the
  default, short timeout) and "Install Beslintu (safe graphics)"; the boot
  splash is Beslintu's (Plymouth theme in the live initrd), and the live
  desktop shows the Beslintu wallpaper. The installer app's own screens stay
  Ubuntu's; the branding checklist marks that row n/a with the reason.
- **Built on this PC, nothing uploaded.** The ISO is about 6.5 GB (over
  GitHub's 2 GB file limit). `scripts/build-iso [STOCK_ISO]` writes it to
  `out/` and, when the Ventoy disk is mounted, to its `ISO/` folder. Rebuild
  when Ubuntu ships a point release or when wanted; an installed machine
  updates itself from stable anyway.
- **Ventoy route.** The Beslintu ISO replaces the stock-ISO route for family
  machines: `beslintu-main.yaml` moves into the ISO and leaves Ventoy's menu.
  The stock ISO stays on Ventoy with only `beslintu-dev.yaml`, for new dev
  disks (rare).

## Acceptance criteria
- [ ] `scripts/build-iso` builds the ISO from the stock 26.04.x desktop ISO;
      a new dev-side tool (`xorriso`) is logged in DECISIONS
- [ ] An ISO check (`tests/iso-check`) confirms the answer file, the packages
      and keyring, the boot menu titles and that the boot setup matches the
      stock ISO's
- [ ] In the test VM (development aid, not the milestone check): online and
      offline installs from the ISO end on a Beslintu login screen with the
      stable source set up; offline, the apps arrive at a later online boot
- [ ] Boot menu, splash and live desktop say Beslintu; BRANDING.md's
      installer row updated (installer screens n/a)
- [ ] Ventoy: the Beslintu ISO boots from Ventoy with no auto-install menu;
      the stock ISO offers only `beslintu-dev.yaml`; README and
      `ventoy/README.md` describe the new route
- [ ] The owner installs one real family PC from the ISO (M4 done)

## Test seams
- `tests/iso-check ISO`: reads the built ISO with `xorriso` (no boot) and
  checks its contents and boot records against the stock ISO.
- The answer file stays covered by `tests/answer-files.py` in the release
  test (it moves from `ventoy/script/` to the ISO's source folder).
- The VM tooling in `~/.cache/beslintu-vm/` (QEMU, QMP screenshots) boots
  the ISO itself, with and without network.

## Out of scope
- Rebranding the installer app (a snap inside the ISO).
- Hosting the ISO for download.
- A dev-disk ISO (dev disks keep the Ventoy route).

## Comments
- 2026-12-09 (Claude Code): Scope agreed with the owner in chat: repack the
  official ISO, built on this PC onto Ventoy, branded live session with the
  installer left as is, Beslintu packages on the ISO for offline installs,
  family-only, replaces the Ventoy main route, done when one real PC is
  installed from it.
