# Beslintu

Beslintu is a personal OS built on Ubuntu 26.04 LTS. The portable NVMe disk is
the development machine; changes made here are packaged, published to Beslintu's
own apt repo, and arrive on every other Beslintu machine as ordinary system
updates. See `docs/DESIGN.md` and `docs/MILESTONES.md`; taking over the work:
`docs/HANDOFF.md`.

## Packages
- `beslintu-base`: the Beslintu apt source and key, zram swap, memory and
  journal limits, short apt timeouts, automatic daily updates (Beslintu,
  Ubuntu, Brave, AnyDesk; never an automatic restart); recommends firmware and
  drivers, printer and scanner drivers and Document Scanner; laptops stop
  charging at about 80% (switch in Settings > Power); the disk cleans up after
  itself and warns in plain words when it's full or failing.
- `beslintu-apps`: Brave and AnyDesk from their repos, Discord and Parsec kept
  current by a daily helper, Firefox removed, Brave as default browser;
  Universal Edit as the app that opens pictures, video, music, PDFs, text and
  3D models;
  LibreOffice saving Word, Excel and PowerPoint files, with fonts the size of
  Microsoft's; GSConnect to link Android phones and iPhones (KDE Connect app);
  on machines that log in automatically, apps stop asking for the keyring
  password (asked once, then never again).
- `beslintu-look`: the desktop look: panel at the bottom (Dash to Panel), dark
  red theme, eclipse wallpaper and lock screen, and the status card (free disk
  space, CPU and GPU temperature and power use on the desktop), as defaults users can change;
  also the login screen, boot splash and a floating On-Screen Keyboard (Show Apps
  or the panel button); full-range colour on TVs that can show it (asked once per TV);
  right-click > New Document in Files (text, Word, Excel, PowerPoint), and
  Copy path, Open as administrator and Make picture smaller; Windows' shortcuts
  (Super+E Files, Super+I Settings, Super+Shift+S screenshot, Ctrl+Shift+Esc
  Task Manager) and clipboard history on Super+V; Super+Shift+D (or Desktop
  Items in the system menu) hides the desktop icons and cards to show only the
  wallpaper; on touch screens the keyboard
  opens when a field is tapped (also on the lock and login screens), and small
  built-in screens such as a handheld's start at 150 %.
- `beslintu-games`: Steam (Valve's repo), Heroic for Epic, GOG and Amazon games,
  and Windows games and installers that open with Proton by double-click (their
  games then appear in the app menu); GameMode, and the 32-bit NVIDIA libraries
  where the NVIDIA driver is installed. Removable; the games and launchers stay.
- `beslintu-desktop`: base + apps + look, and recommends games. What a normal
  machine installs.
- `beslintu-portable`: only for a system running from a USB disk (the dev
  disk): generic initramfs, a hidden boot menu (Esc) with safe-graphics and Ventoy entries,
  removable-media EFI path, hibernation and USB autosuspend off, TRIM;
  an SSH card on the desktop with the hosts in `~/.ssh/config` (click to connect).

Package files live in `packages/<name>/` laid out as on the target system;
`debian/` says which files go where.

## A new machine
From the enclosure: boot it, press Esc when Ventoy offers to start Beslintu,
pick `beslintu-26.04.1-amd64.iso`, then "Install Beslintu". The installer
asks for language, keyboard, network (Wi-Fi), disk and user. **On "Choose
where to install", switch the drive to the PC's own disk**: started from the
enclosure, the installer pre-selects the enclosure (the dev disk). The rest,
Beslintu included, is automatic, and the machine starts as Beslintu even
without internet (the apps follow once it is online). The ISO also works
written to a USB stick. Build it with `scripts/build-iso` (needs `xorriso`;
it copies the ISO to the enclosure's `ISO` folder when that is mounted) and
check it with `tests/iso-check`.

A new dev disk: pick `ubuntu-26.04.1-desktop-amd64.iso`, then
`beslintu-dev.yaml` (testing channel, plus beslintu-portable). Details in
`ventoy/README.md`; after changing those files run `scripts/ventoy-setup`
with the enclosure plugged in.

By hand: install Ubuntu 26.04, then:

```
wget -qO- https://darkbepo.github.io/beslintu/bootstrap.sh | sudo sh
```

Stable channel by default; add `-s -- --channel testing` after `sh` for testing.

## Website
`site/` is the public page at https://beslintu.polisi.dk: one line ("Get
better. Get Beslintu.") and a download button for the installer ISO. It is
served by Caddy on the Mac mini; `scripts/site-deploy` publishes the page
together with the newest `out/beslintu-*-amd64.iso` and its `.sha256` (asks
for the Mac mini's sudo password). Run it again after each `scripts/build-iso`.
For a USB-disk install also run `sudo apt install beslintu-portable`. NVIDIA is
per machine: `sudo ubuntu-drivers install`.

## Changing Beslintu
1. Edit files under `packages/` (and `debian/` for new files or packages),
   with a check in `tests/acceptance.sh`. Commit.
2. `scripts/release`: build, container test, publish to testing. The dev disk
   (on testing) installs it by itself within a day (or now: Beslintu Updater, or
   `sudo /usr/lib/beslintu/update-now` over SSH).
3. Once it has proved itself: `scripts/promote` to send it to every machine on
   stable.

Never change the dev disk by hand for something other machines should get:
only what is in this repo reaches them.

`wallpaper.py`, `wallpaper_v2.py`: generated black-and-red eclipse wallpaper
(branding is M3). `scripts/migrate-dev-disk` is the one-off move of the dev
disk from the old setup scripts (now deleted; see git history) onto the
packages.

Beslintu is not affiliated with or endorsed by Canonical. Ubuntu is a
trademark of Canonical Ltd.

## Making a release

```
scripts/keygen      # once: creates the signing key, prints how to back it up
scripts/build       # packages into out/ (version YYYY.MM.DD.N)
scripts/release     # build, container test, publish to resolute-testing, push
scripts/promote     # test on stable, copy testing to resolute-stable, push
scripts/drift       # read-only: hand-made changes in /etc and /usr/local (sudo for all)
```

The apt repo lives on the `gh-pages` branch, checked out as a worktree in
`public/` (`git worktree add public gh-pages` on a fresh clone) and served at
https://darkbepo.github.io/beslintu/.

`scripts/test DIR [channel]` runs the acceptance test (`tests/acceptance.sh`)
against a repo directory in a fresh Ubuntu 26.04 container;
`scripts/test --live [channel]` runs it against the published site.

**Signing key backup.** The private key must also live somewhere that is not
the dev disk (separate USB stick, or the password manager):

```
gpg --armor --export-secret-keys "$(cat keys/fingerprint)" > /path/to/usb/beslintu-signing-key.asc
```

To restore on a new PC: `gpg --import beslintu-signing-key.asc`.
