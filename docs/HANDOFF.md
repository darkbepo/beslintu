# Handoff: picking up Beslintu

For an AI session (any tool) or person taking over. Read `AGENTS.md` first
(the workflow), then this, then `docs/SESSION_LOG.md` (newest entry = where
work stopped). `README.md` covers the packages and the release commands;
`docs/DESIGN.md` how each part works; `docs/DECISIONS.md` why.

## Where things are (2026-12-07)
- **Dev disk**: hostname `manly-nvme`, a portable NVMe disk, currently in the
  owner's ThinkPad (which also has Windows on its internal disk). On the
  `resolute-testing` channel. This is where all work happens.
- **Desktop PC**: the first client, on `resolute-stable`, installed from the
  Ventoy `beslintu-main` entry. Runs 2026.12.06.7 (the status card).
- **Testing** has 2026.12.07.5 (branding, splash, quiet boot, floating
  keyboard). **Stable** still has 2026.12.06.7: nothing newer is promoted
  until the M2 24-hour test is checked.
- **Milestones**: M1 done; M2 and M3 active; M4 (installer ISO) planned.

## Open work, in order
1. **M2 check** (spec 002 ticket 04): the desktop PC should still be on
   2026.12.06.7 with the status card, updated by itself and booting normally.
   The owner checks it at the PC or over AnyDesk; ask them. Then close the
   ticket and mark M2 done.
2. **Dev disk reboot check** (spec 004 tickets 03, 04, 05): after a reboot
   the owner should see no boot menu (Esc opens it), no text, the eclipse
   splash, the new login screen and Beslintu in Settings > About. Ask them
   what they saw; you can't see the screen during boot.
3. **VM checks** (ticket 04): fresh plain and encrypted installs in the test
   VM, upgraded to testing; screenshot the splash, disk-password prompt
   (ticket 03's last criterion), login screen and About page. VM tooling:
   `~/.cache/beslintu-vm/run.sh install|boot [net|nonet]` (QEMU with the
   Ventoy ISO and answer file, QMP socket for screenshots). The old VM disk is
   gone, so start with `install`.
4. Update `docs/BRANDING.md`, then `scripts/promote` (after 1), and mark M3
   done if the checklist allows (the installer row belongs to M4).
5. Spec 004 is the last planned spec. The next step is agreeing on M4 with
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
- **Login screen tests**: the greeter can be run the same way with a custom
  session mode whose `parentMode` is `gdm`. The mode file must be in an XDG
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
