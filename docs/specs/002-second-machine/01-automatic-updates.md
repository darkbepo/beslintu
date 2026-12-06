# 01: Automatic updates in beslintu-base

Status: done
Blocked by: None
Milestone: M2
Goals: G1, G2

Spec: `docs/specs/002-second-machine.md`

## What to build
Every Beslintu machine updates itself daily with no clicks: Beslintu from the
machine's own channel, Ubuntu security and bug-fix (`resolute-updates`)
updates, and Brave and AnyDesk from their vendors. Never an automatic restart.
Removing `beslintu-base` returns the machine to Ubuntu's default (security
only). Released to testing, so the dev disk starts updating itself.

## Acceptance criteria
- [x] `beslintu-base` ships an unattended-upgrades drop-in allowing Beslintu, Ubuntu `resolute-updates`, Brave (`Brave Software`) and AnyDesk (`philandro Software GmbH`) on top of Ubuntu's defaults
- [x] Automatic reboot is off; the daily list refresh and unattended-upgrade settings are on
- [x] Container test: the drop-in's content is asserted, and an unattended-upgrades dry run on a machine with the previous version lists the newer Beslintu packages
- [x] Purge removes the drop-in and apt still works
- [x] Released to testing; on the dev disk `unattended-upgrade --dry-run` would install Beslintu updates

## Comments
- 2026-12-06: Released as 2026.12.06.2. Dev-disk dry run (with the drop-in
  copied in temporarily, since the disk still ran .7) listed beslintu-apps,
  -base, -desktop and -portable for upgrade; no conffile prompts.
