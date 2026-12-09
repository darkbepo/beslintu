# 03: VM installs online and offline

Status: done
Blocked by: None
Milestone: M4
Goals: G4

Spec: `docs/specs/009-installer-iso.md`

## What to build
Boot the built ISO in the test VM (`~/.cache/beslintu-vm/`), install with
and without network, screenshot the result.

## Acceptance criteria
- [x] Online install: Beslintu login screen, stable source, beslintu-desktop installed
- [x] Offline install: Beslintu login screen and stable source at first boot; apps arrive once online

## Comments
- 2026-12-09: both in the VM with Secure Boot. The installer asked only
  language, keyboard, network, disk/encryption and account, then installed.
  Online (about 25 minutes, most of it Ubuntu's own security updates): first
  boot shows the Beslintu login; stable source; beslintu-desktop, apps, Brave
  and AnyDesk installed; first boot removed itself. Offline (about 10
  minutes): Beslintu login straight away; base, look and
  systemd-zram-generator installed from the ISO; stable source set; first
  boot waited. After a restart with network, first boot installed
  beslintu-desktop and the apps (about 7 minutes) and removed itself.
- Seen in passing: on the offline install, a "382 updates available"
  notice came at the first login after the apps arrived (update-notifier
  started before Beslintu's settings were installed). Checked after a
  restart: no notice in the 7 minutes after the next login, so it is a
  one-off on that first login.
