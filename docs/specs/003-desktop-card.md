# 003: Desktop status card

Status: in-progress
Blocked by: None
Milestone: M3
Goals: G3, G2

## Problem Statement

People coming from Windows are used to checking "This PC" for free disk space,
and they have no easy way on Ubuntu to see whether the machine is running hot.
On a family machine nobody opens Disk Usage Analyzer or a terminal, so a full
disk or an overheating laptop goes unnoticed until something breaks. The owner
wants every Beslintu machine to show this at a glance, on the desktop, without
popups or extra apps, as part of the Beslintu look.

## Solution

A small see-through **status card** drawn on the desktop in the top-left
corner of the main screen, below the top bar (desktop icons fill from the
right, so they don't collide). It shows two things:

- **Disks:** each real disk the user has mounted, with a bar and "36 GB free of
  187 GB".
- **Temperatures:** CPU and GPU temperature side by side on one line, where
  the hardware reports them.

It stays quiet: a line turns amber or red when a disk is nearly full or a part
is running hot, and nothing else happens. It ships as Beslintu's own GNOME
Shell extension in `beslintu-look`, so every Beslintu machine gets it as a
normal update. A user who doesn't want it turns it off in the Extensions app,
and it stays off.

## User Stories

1. As a family member, I want to see how much free space my disks have when I look at the desktop, so that I notice before the disk is full.
2. As a family member, I want the card to show free space in GB like Windows does, so that I understand it without learning anything new.
3. As a family member, I want a disk line to turn amber when it is nearly full and red when it is almost full, so that I notice without reading numbers.
4. As a family member, I want to see the CPU temperature, so that I can tell when the machine runs hot.
5. As a family member, I want to see the GPU temperature next to the CPU's where the machine reports it, so that the usual hot parts are covered on one line.
6. As a family member, I want a temperature to turn amber or red when it nears the part's limit, so that I notice overheating without knowing what is normal.
7. As a family member, I want the card in the top-left corner, so that it doesn't collide with desktop icons, which fill from the right.
8. As a family member, I want windows to cover the card like they cover the wallpaper, so that it never gets in the way of my work.
9. As a family member, I want the card never to pop up, make sounds or send notifications, so that it is calm.
10. As a family member, I want clicks to go through the card to the desktop, so that it never blocks icons or the right-click menu.
11. As a family member, I want a USB stick or external disk to appear on the card while it is plugged in, so that I see its space too.
12. As a family member, I want boot partitions, snaps and other system mounts left off the card, so that only real disks show.
13. As a family member, I want lines for sensors my machine doesn't have to be left out, so that the card never shows blanks or errors.
14. As a user, I want to turn the card off in the Extensions app, so that I can keep a clean desktop.
15. As a user, I want the card to stay off after I turn it off, even after Beslintu updates, so that my choice is kept.
16. As the owner, I want the card on every Beslintu machine through `beslintu-look`, so that the laptop and family machines get it as an update.
17. As the owner, I want the card to use no extra packages and to read only what the kernel already exposes, so that it adds no dependency to break (G2).
18. As the owner, I want the card to be light on CPU, so that laptops don't lose battery to it.
19. As the owner, I want a broken card never to break the desktop, so that a GNOME update can at worst disable the card (G2).
20. As the owner, I want the card's text to match the Beslintu look (dark, see-through, red accent), so that it looks like part of Beslintu (G3).
21. As the owner, I want the sensor and disk logic tested in the release test, so that a mistake there never reaches stable.

## Implementation Decisions

- **A Beslintu GNOME Shell extension** with its own UUID
  (`status-card@beslintu.github.io`), shipped system-wide in `beslintu-look`
  next to Dash to Panel, declaring support for GNOME Shell 50. No new
  dependencies.
- **Turned on by default** through the `enabled-extensions` default in
  `91_beslintu-look.gschema.override`. Users who already changed that list
  (the dev disk does) get it added once by `look-setup` (a second once-per-user
  step with its own marker), so turning it off later sticks.
- **Placement.** The card is added to the shell's desktop background layer on
  the primary monitor, at the top-left of the work area with a margin. Windows
  and desktop icons draw above it; it takes no input, so clicks reach the
  desktop. It moves with monitor and work-area changes.
- **Two modules.** A small pure module does all decisions: which mounts count
  as disks, how they are named, which hwmon sensors are CPU and GPU,
  warning levels and text formatting. The extension module only reads the
  files, calls the pure module, and draws. The pure module imports nothing
  from GNOME Shell, so it can be tested outside it.
- **Disks.** Read from `/proc/self/mounts` and free space via Gio filesystem
  info. Shown: `/` (named "System"), a separate `/home` ("Home"), and real
  filesystems (ext4, btrfs, xfs, ntfs, ntfs3, exfat, vfat, f2fs) mounted under
  `/media`, `/run/media` or `/mnt`, named by their mount folder. Left off:
  everything under `/boot`, `/snap`, read-only mounts, and filesystems under
  1 GB. Each mount device appears once. Amber at 85 % used, red at 95 %.
- **Temperatures.** Read from `/sys/class/hwmon`:
  - CPU: `k10temp` (Tctl), `coretemp` (Package), or `zenpower`; amber 85 °C,
    red 95 °C.
  - GPU: `amdgpu` (edge) or `nouveau`/`i915`/`xe` where they report one; amber
    85 °C, red 95 °C. NVIDIA's own driver reports nothing in hwmon and is left
    out rather than running `nvidia-smi` every few seconds.
  - CPU and GPU share one line ("CPU 48 °C   GPU 44 °C"); each value turns
    amber or red on its own. Disk temperatures are not shown (dropped by the
    owner on 2026-12-06 to keep the card short).
  - A sensor that is missing or unreadable is left out; with neither, there
    is no temperature line. In a VM the card
    shows disks only.
- **Refresh.** Temperatures every 5 s, disks every 30 s and when mounts change.
  Reads are asynchronous so the shell never stalls on a slow disk. All timers
  are removed when the extension is disabled.
- **Look.** Dark see-through rounded card (black at about 55 % like the panel),
  white text, Yaru red for "red", amber for "amber", compact width (~260 px at
  100 % scale), follows the text scaling setting.
- **Language.** English labels for now.

## Testing Decisions

- **Pure-module tests in the container test (new seam).** `gjs` runs a test
  file against the pure module with fixture data: sample `/proc/self/mounts`
  lines and fake hwmon trees (AMD desktop, Intel laptop, the dev disk's
  ThinkPad, a VM with no sensors). Checks: the right disks are shown and named,
  boot/snap/small/read-only mounts are left out, duplicates collapse, the
  right sensors become CPU and GPU, thresholds give normal/amber/red, and
  formatting ("36 GB free of 187 GB", "52 °C").
- **Package checks in the container test (existing seam).** The extension's
  files are installed, its metadata lists shell version 50, the override's
  `enabled-extensions` contains its UUID, `look-setup` adds it to a user list
  that lacks it exactly once and leaves a list that already has it alone, and
  purge removes the files.
- **Manual check on the dev disk, then the laptop.** Pass: the card shows
  top-left after login with the disks and temperatures this machine has,
  windows cover it, icons and right-click on the desktop still work, it can be
  turned off in Extensions and stays off after logging out and in, and
  `top` shows gnome-shell's CPU use unchanged at idle.
- **Prior art:** `tests/acceptance.sh` "Look (beslintu-look)" section and its
  `look-setup` stub test.

## Out of Scope

- CPU, memory, battery, network, uptime and Beslintu status lines (offered
  and declined, 2026-12-06).
- Notifications or sounds for full disks or high temperatures.
- Settings for the card (position, size, which lines); turning it off is the
  only option.
- NVIDIA proprietary-driver GPU temperature.
- Translations.
- Clicking the card to open Disk Usage Analyzer or similar.
- Disk temperatures (built, then dropped by the owner on 2026-12-06).

## Further Notes

- Risk to G2: GNOME Shell extensions can break with a GNOME update. Here the
  shell then only disables the card; the desktop keeps working. The card
  touches nothing outside its own actor.
- Desktop icons (DING) draw a transparent full-screen window above the
  background layer; the card shows through it and clicks go to DING, which is
  what we want. The manual check confirms this.

## Comments
