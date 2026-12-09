# Handoff: picking up Beslintu

For an AI session (any tool) or person taking over. Read `AGENTS.md` first
(the workflow), then this, then `docs/SESSION_LOG.md` (newest entry = where
work stopped). `README.md` covers the packages and the release commands;
`docs/DESIGN.md` how each part works; `docs/DECISIONS.md` why.

## Where things are (2026-12-09)
- **Dev disk**: hostname `manly-nvme`, a portable NVMe disk, currently in the
  owner's ThinkPad (which also has Windows on its internal disk). On the
  `resolute-testing` channel. This is where all work happens.
- **Desktop PC**: the first client, on `resolute-stable`, installed from the
  Ventoy `beslintu-main` entry. It updates itself daily.
- **Testing and stable** both have 2026.12.09.1 (adds the SSH card, keyring
  fix, login eclipse behind the avatar and the TV colour service), promoted
  on 2026-12-09.
- **Milestones**: M1 and M2 done; M3 active; M4 (installer ISO) planned.

## Open work, in order
1. **Desktop PC got the branding**: on its next daily update the desktop PC
   gets 2026.12.09.1. After it reboots, ask the owner: no text at boot,
   the eclipse splash and login screen, Beslintu in Settings > About. It
   keeps os-prober, so a boot menu there is expected only if it dual-boots.
2. **Owner checks of the newest release**: the login eclipse behind the
   avatar on the dev disk (ticket 006/03), and the TV colour check on the X13
   with the Samsung (spec 007; set the range to automatic first).
3. **Dev disk splash**: the owner saw no menu and no text (ticket 05 done),
   but hasn't confirmed the eclipse splash or the login screen (ticket 04's
   "Dev disk reboot" criterion). Ask.
4. **VM checks** (ticket 04): fresh plain and encrypted installs in the test
   VM (the ISO is in the dev disk's own Ventoy partition, `ISO/`); screenshot the splash, disk-password prompt (ticket 03's last
   criterion), login screen and About page. VM tooling:
   `~/.cache/beslintu-vm/run.sh install|boot [net|nonet]` (QEMU with the
   Ventoy ISO and answer file, QMP socket for screenshots). The old VM disk is
   gone, so start with `install`.
5. M3 end: `docs/BRANDING.md` is current (2026-12-09), but three rows are
   still Ubuntu and unplanned (first-login welcome, Software Updater, motd
   texts). Ask the owner whether to plan them in M3 or move them to the
   backlog, then mark M3 done (the installer row belongs to M4).
6. Spec 004 is the last planned spec. The next step is agreeing on M4 with
   the owner.

## How to work here
- **Release**: in a terminal tab the owner can see, run
  `export GPG_TTY=$(tty); scripts/release`. The signing key stays on this PC;
  the owner types the gpg passphrase if asked. It builds, runs the full
  container test (`tests/acceptance.sh`, about 15 minutes, must end with
  `ALL PASSED`), publishes to testing and pushes.
- **After a release**: GitHub Pages lags a minute or two. Check
  `https://darkbepo.github.io/beslintu/dists/resolute-testing/main/binary-amd64/Packages`
  shows the new version before running `sudo apt update && sudo apt full-upgrade`
  on the dev disk, or apt gets only Ubuntu's updates. The owner types sudo
  passwords; never type them yourself.
- **Shell changes** (extensions, login screen, keyboard) need the owner to
  log out and in on Wayland. To see them without that, use
  `tests/headless-shell/run OUTDIR`: a throwaway headless GNOME Shell that
  opens and drags the floating keyboard and saves screenshots. Copy its
  pattern for other shell tests. Set every XDG dir **before**
  `dbus-run-session`, or the test's dconf writes into the owner's real
  settings. That happened once on 2026-12-07 and was undone.
- **Login screen tests**: `tests/headless-shell/greeter [--no-eclipse] [WxH ...]`
  runs the greeter headless at several screen sizes with the login eclipse
  extension, saves the user list and password prompt (with your real user
  from AccountsService) and fails unless the eclipse is centred on the
  avatar. It works with a
  custom session mode whose `parentMode` is `gdm`. The mode file must be in an XDG
  system data dir, and helper extensions must be system extensions with
  `session-modes` in their metadata.
- **Boot changes** (GRUB, Plymouth, initramfs) can't be seen from a running
  system. The container test checks the files; the real check is a reboot by
  the owner or the VM.

## Vendored code
- `packages/look/usr/share/gnome-shell/extensions/dash-to-panel@jderose9.github.com`:
  unmodified.
- `.../gjsosk@vishram1123.com` (GJS OSK v53, from extensions.gnome.org):
  patched in one place, a grip on the move bar (`grip.svg`, a `.moveHandle`
  rule at the end of `stylesheet.css`, `2 *` background-size on the two
  `moveHandle*.set_style` lines in `extension.js`). Reapply when updating.
  Its schemas live in `/usr/share/glib-2.0/schemas`, not in the extension,
  so `91_beslintu-look.gschema.override` can set defaults.
- The Show Apps launcher `/usr/lib/beslintu/keyboard-toggle` opens and closes
  the keyboard by setting `org.gnome.shell.extensions.gjsosk.indicator opened
  true`; the extension flips the keyboard and resets the key.

## Gotchas already paid for
- Ubuntu 26.04 uses dracut; `update-initramfs` is a wrapper that defers to a
  trigger inside dpkg.
- Ubuntu's `30_os-prober` forces a 10 s visible GRUB menu when it finds
  another OS. The portable package sets `GRUB_DISABLE_OS_PROBER=true`.
- GNOME's built-in on-screen keyboard only appears when an app reports a
  focused text field, and Brave doesn't. That's why GJS OSK is used.
- `look-setup` (autostart) changes each user's lists once per step, with
  markers in `~/.local/state/beslintu/`. Defaults go in the gschema override;
  `look-setup` is only for users who already changed a list.
