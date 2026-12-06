# 01: Automatic updates in beslintu-base

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-06 16:47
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
- [ ] `beslintu-base` ships an unattended-upgrades drop-in allowing Beslintu, Ubuntu `resolute-updates`, Brave (`Brave Software`) and AnyDesk (`philandro Software GmbH`) on top of Ubuntu's defaults
- [ ] Automatic reboot is off; the daily list refresh and unattended-upgrade settings are on
- [ ] Container test: the drop-in's content is asserted, and an unattended-upgrades dry run on a machine with the previous version lists the newer Beslintu packages
- [ ] Purge removes the drop-in and apt still works
- [ ] Released to testing; on the dev disk `unattended-upgrade --dry-run` would install Beslintu updates

## Comments
