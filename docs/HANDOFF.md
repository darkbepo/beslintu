# Handoff: picking up Beslintu

For an AI session (any tool) or person taking over. Read `AGENTS.md` first
(the workflow), then this, then `docs/SESSION_LOG.md` (newest entry = where
work stopped). `README.md` covers the packages and the release commands;
`docs/DESIGN.md` how each part works; `docs/DECISIONS.md` why.

## Where things are (2026-12-10)
- **Dev disk**: hostname `manly-nvme`, a portable NVMe disk, currently in the
  owner's ThinkPad (which also has Windows on its internal disk). On the
  `resolute-testing` channel. This is where all work happens. Its Ventoy
  partition holds the Beslintu installer ISO and the stock Ubuntu ISO; Ventoy
  starts the disk's own Beslintu after 3 s (Esc for the ISO list).
- **Desktop PC**: the first client, on `resolute-stable`, installed from the
  old Ventoy `beslintu-main` entry. It updates itself daily.
- **Channels**: testing and stable both have 2026.12.10.5 (games, spec 010,
  everyday pieces, spec 011, and power on the status card, spec 012).
- **Milestones**: M1 to M3 and M6 (everyday ready, spec 011) done. M4
  (installer ISO, spec 009) active, only ticket 05 left: the owner installs
  a real family PC. M5 (gaming, spec 010) active, only ticket 05 left: the
  owner's real game checks.
- **Installer ISO**: `scripts/build-iso` (about a minute; copies it to the
  Ventoy `ISO` folder when mounted; needs the stock Ubuntu ISO there),
  checked by `tests/iso-check`. It carries stable's base and look packages,
  so it is rebuilt after each promote. The one on beslintu.polisi.dk is
  2026.12.10.3.

## Open work, in order
0. **Spec 012 owner look**: after logging out and in, the Power row on the
   status card of the ThinkPad and the desktop PC, idle and under load.
1. **Ticket 010/05**: the owner plays a Steam game, an Epic/GOG game in
   Heroic and a double-clicked DRM-free installer on this laptop and the
   NVIDIA PC. The first real Proton run happens there: watch
   `~/Games/Windows/beslintu-run.log`, the AppArmor profile for umu-run
   (decision 0032) and the GE-Proton download (about 500 MB, once per
   machine, by the vendor-apps timer).
2. **Spec 011 owner checks** (unticked "Owner, after the release" lines in
   tickets 01, 03, 05 and 06): a real printer and scanner, battery limit in
   Settings, controllers in Steam, phone pairing with GSConnect and iPhone
   photos.
3. **Ticket 009/05**: how the owner installs the real PC. Started from the
   enclosure, the installer pre-selects the enclosure's own disk (the dev
   disk) as the target; from a USB stick written with the ISO it doesn't.
   See the ticket's comments. The owner chose the enclosure and picks the
   drive by hand. M4 is done when that PC reaches the Beslintu desktop with
   the apps.
4. **Owner checks**: the TV colour check on the X13 (spec 007; set the range
   to automatic first) and the SSH card (spec 005).
5. **Site redeploys**: `scripts/site-deploy` asks for the Mac mini's sudo
   password at the end; type it in time or sudo times out, then simply rerun
   it (the ISO is already there, so it takes seconds).
6. **VM tooling** (`~/.cache/beslintu-vm/`, outside the repo):
   `run-iso.sh ISO [net|nonet] [fresh]` installs from an ISO with Secure Boot
   (`run-iso.sh - net` boots the installed disk);
   `run-ventoy.sh /dev/sda [fresh]` boots the real enclosure through a
   throwaway write layer (needs `sudo setfacl -m u:manly:r /dev/sda` after
   each replug). `vmctl.py` takes screenshots and sends keys and clicks;
   test account in `account.txt` (don't print it).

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
  patched in two places (reapply when updating):
  1. a grip on the move bar (`grip.svg`, a `.moveHandle` rule at the end of
     `stylesheet.css`, `2 *` background-size on the two `moveHandle*.set_style`
     lines in `extension.js`);
  2. touch and lock screen (spec 019, comments marked `Beslintu:`):
     `session-modes` user, unlock-dialog and gdm in `metadata.json`; the last
     input device from `global.backend` "last-device-changed" instead of the
     stage's "event" signal (gone in Shell 50, so tapping a field never opened
     it); guards for a missing keyboard or event actor and the doubly
     destroyed quick-settings toggle. Checked by `tests/headless-shell/run lock`
     and `greeter`.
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
