# 04: beslintu-apps and beslintu-desktop

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-05 20:45
Milestone: M1
Goals: G1, G4

Spec: `docs/specs/001-update-pipeline.md`

## What to build
`beslintu-apps` sets up Brave's and AnyDesk's official repos and installs them,
removes and pins away Firefox, makes Brave the default browser and dock entry
(system-wide override), and ships the Discord/Parsec updater with its timer.
`beslintu-desktop` is the metapackage (base + apps).

## Acceptance criteria
- [ ] Brave and AnyDesk installed from their vendors' repos via the bootstrap
- [ ] Firefox pinned away; snap removed once in postinst (skipped where snapd is absent)
- [ ] Brave is default browser and in the dock for new and existing users
- [ ] Discord/Parsec updater installs the vendor's latest `.deb`, does nothing if current, exits 0 when offline
- [ ] Daily + after-boot timer enabled (asserted as files in the container)
- [ ] Removing `beslintu-apps` leaves Brave, AnyDesk, Discord and Parsec working
- [ ] `beslintu-desktop` pulls in base and apps

## Comments
