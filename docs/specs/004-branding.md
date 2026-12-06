# 004: Branding

Status: in-progress
Blocked by: None
Milestone: M3
Goals: G3, G2

## Problem Statement

A Beslintu machine already looks like Beslintu once you are logged in (theme,
panel, wallpaper, status card), but everything around that still says Ubuntu:
the boot splash shows the PC maker's logo with "ubuntu" under it, the login
screen is stock Ubuntu, Settings › About shows the Ubuntu logo and "Ubuntu
26.04.1 LTS", and the boot menu, console login and system tools name Ubuntu
too. The owner wants a machine to say Beslintu wherever a person looks, while
every program that checks "is this Ubuntu?" keeps working.

## Solution

Beslintu gets a logo, the **eclipse ring** (a black disc with a glowing red
ring, as on beslintu.polisi.dk), with a "Beslintu" wordmark. The visible
system name becomes **"Beslintu 26.04 LTS"** (following Ubuntu's point
releases, e.g. 26.04.2). It appears in:

- **Settings › About:** Beslintu logo and name.
- **Boot menu:** the GRUB entries read "Beslintu" (seen on the dev disk and
  whenever the menu is shown).
- **Boot splash:** a Beslintu splash. Black, the eclipse ring glowing and
  slowly pulsing, "Beslintu" underneath; the disk-password prompt uses the
  same look.
- **Login screen:** the eclipse lock-screen image behind the user list and
  the Beslintu logo below it.
- **Straight, quiet boot** (added 2026-12-07, ticket 05): no boot menu to
  wait through (on the dev disk Esc opens it) and no text during boot or
  shutdown, only the splash.
- **Console and tools:** the text login, `hostnamectl` and `lsb_release` say
  Beslintu.

Under the hood the system still identifies as Ubuntu (`ID=ubuntu`), so the
drivers tool, PPAs, snaps, Steam and installers that check for Ubuntu behave
exactly as before. Every Beslintu machine gets this as a normal update;
removing the packages brings Ubuntu's branding back.

## User Stories

1. As a family member, I want Settings › About to show the Beslintu logo and "Beslintu 26.04 LTS", so that I know what my computer runs.
2. As a family member, I want a Beslintu boot splash instead of "ubuntu" under the PC maker's logo, so that the machine looks like one product from power-on.
3. As a family member with an encrypted disk, I want the disk-password prompt to look like the Beslintu splash, so that it doesn't look like a different system.
4. As a family member, I want the login screen to show the eclipse image and the Beslintu logo, so that it matches the lock screen and desktop.
5. As the owner, I want the boot menu entries to say Beslintu, so that the dev disk's menu is branded too.
6. As the owner, I want the text console login and `hostnamectl` to say Beslintu, so that remote and recovery sessions look right.
7. As the owner, I want the version shown to follow Ubuntu's point releases (26.04.1, 26.04.2...), so that "which release?" stays answerable.
8. As the owner, I want the system ID to stay `ubuntu`, so that programs which check for Ubuntu keep working (DESIGN rule: only visible branding changes).
9. As the owner, I want Ubuntu's own updates to the name files (base-files) never to undo the branding or to stop with a config-file question, so that updates stay unattended (G1, G2).
10. As the owner, I want a boot splash change never to leave a machine unbootable, so that G2 holds; a broken splash must fall back to text, never block the boot.
11. As the owner, I want the splash to work on the dev disk's generic initramfs (dracut) and on normal installs (initramfs-tools), so that both kinds of machine get it.
12. As the owner, I want removing `beslintu-base` / `beslintu-look` to restore Ubuntu's name, logo, splash and login screen, so that opting out is clean.
13. As the owner, I want a written branding checklist with every place a person can see the system's name, so that G3's metric ("spots still saying Ubuntu") can be counted.
14. As the owner, I want the release test to check the name files, the logo, the splash and the login-screen settings, so that a broken branding change never reaches stable.

## Implementation Decisions

- **Logo assets** (in `beslintu-base`, so even a machine without the look is
  named and logoed right): the eclipse ring as a scalable icon
  `beslintu-logo` plus `beslintu-logo-text` / `beslintu-logo-text-dark`
  (ring + wordmark) in the hicolor icon theme, and PNG renders where a
  component needs a bitmap (login screen, splash).
- **Name files** (`beslintu-base`):
  - `/usr/lib/os-release` (base-files) is diverted with `dpkg-divert`;
    Ubuntu's copy is kept beside it, and Beslintu's is generated from it:
    `NAME="Beslintu"`, `PRETTY_NAME="Beslintu <Ubuntu VERSION>"` (e.g.
    "Beslintu 26.04.1 LTS"), `LOGO=beslintu-logo`, `HOME_URL` the Beslintu
    site; `ID=ubuntu`, `ID_LIKE=debian`, `VERSION_ID`, codenames and the
    other fields copied unchanged. A dpkg trigger or apt hook regenerates it
    whenever base-files updates Ubuntu's copy, so point releases show.
  - `/etc/issue` and `/etc/issue.net` diverted the same way ("Beslintu
    26.04.1 LTS \n \l").
  - `/etc/lsb-release`: only `DISTRIB_DESCRIPTION` changes; `DISTRIB_ID`
    stays `Ubuntu`.
  - GRUB already takes its distributor name from os-release `NAME`; the
    package runs `update-grub` (only where GRUB is installed) so the menu
    entries read Beslintu.
- **Boot splash** (`beslintu-look`): a Plymouth theme `beslintu` (script
  module: black background, eclipse ring with a slow pulsing glow,
  "Beslintu" wordmark, password and message prompts in the same style),
  registered as the default via `update-alternatives` above Ubuntu's themes;
  the initramfs is rebuilt once in postinst (initramfs-tools or dracut,
  whichever the machine uses; skipped in containers). Removing the package
  drops the alternative and rebuilds, so Ubuntu's splash returns.
- **Login screen** (`beslintu-look`): GDM greeter settings via a gdm dconf
  drop-in: Beslintu logo, red accent, dark style. The background image is
  set by whatever GNOME Shell 50 on Ubuntu supports for the greeter; if it
  needs a rebuilt shell-theme resource, that is generated from the installed
  Yaru theme at install time and on Yaru updates (trigger), never shipped as
  a copy that would go stale. The first ticket proves which way works before
  building on it.
- **Branding checklist:** `docs/BRANDING.md` lists each visible spot (About
  page name and logo, boot menu, boot splash, disk-password prompt, login
  screen, lock screen, text console, `hostnamectl`, `lsb_release -d`,
  first-login welcome, Software Updater, the installer) with its status. G3's
  metric counts the open rows. The installer and Ubuntu-branded apps or
  dialogs not covered here stay listed as open (installer: M4).
- **Ubuntu stays Ubuntu where it should:** package names, Ubuntu's servers,
  the `ubuntu-*` tools, "Ubuntu Pro" and Ubuntu's own trademarks in licence
  texts are not touched.

## Testing Decisions

- **Container acceptance test (existing seam):** after installing, os-release
  says `NAME="Beslintu"`, `PRETTY_NAME` starts with "Beslintu 26.04",
  `ID=ubuntu`, `VERSION_ID` matches Ubuntu's copy; reinstalling base-files
  (or feeding it a newer os-release) regenerates Beslintu's copy with the new
  version and no conffile prompt; `/etc/issue` and lsb-release are branded;
  the logo icons exist; the Plymouth theme files exist and are the default
  alternative; the GDM drop-in has the logo; purge restores Ubuntu's
  os-release, issue, lsb-release and splash alternative byte-for-byte.
- **VM boot test (manual, before release):** a VM with a fresh Beslintu
  install (and one with an encrypted disk) upgraded to the candidate
  packages, then rebooted: the Beslintu splash shows, the password prompt
  works and looks right, the login screen shows the eclipse and the logo,
  Settings › About shows Beslintu. A screenshot of each goes into the ticket.
- **Dev disk check (manual):** after the update, a reboot of the dev disk
  shows the splash through its dracut initramfs and the branded boot menu.
- **Prior art:** `tests/acceptance.sh` purge and conffile checks, the VM
  scripts in `~/.cache/beslintu-vm/`.

## Out of Scope

- The installer and its ISO (M4).
- Changing `ID`, package names, Ubuntu's servers or `ubuntu-*` tool names.
- Renaming apps or dialogs that carry Ubuntu's name in their own text (e.g.
  Software Updater messages, "Ubuntu Pro"); they are listed in the checklist
  and stay open unless a later spec handles them.
- A Beslintu GRUB theme (graphics in the boot menu); only the entry names.
- Sounds.

## Further Notes

- G2 risk: the boot splash requires an initramfs rebuild on every machine.
  Plymouth falls back to text if the theme fails, and the rebuild uses the
  machine's own tools, but it is tested in a VM and on the dev disk before
  promoting to stable.
- The desktop PC's 24-hour test (M2) is running while this is built; nothing
  here is promoted to stable until that test is checked.

## Comments
