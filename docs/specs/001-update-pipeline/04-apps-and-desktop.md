# 04: beslintu-apps and beslintu-desktop

Status: done
Blocked by: None
Milestone: M1
Goals: G1, G4

Spec: `docs/specs/001-update-pipeline.md`

## What to build
`beslintu-apps` sets up Brave's and AnyDesk's official repos and installs them,
removes and pins away Firefox, makes Brave the default browser and dock entry
(system-wide override), and ships the Discord/Parsec updater with its timer.
`beslintu-desktop` is the metapackage (base + apps).

## Acceptance criteria
- [x] Brave and AnyDesk installed from their vendors' repos via the bootstrap
- [x] Firefox pinned away; snap removed once in postinst (skipped where snapd is absent)
- [x] Brave is default browser and in the dock for new and existing users
- [x] Discord/Parsec updater installs the vendor's latest `.deb`, does nothing if current, exits 0 when offline
- [x] Daily + after-boot timer enabled (asserted as files in the container)
- [x] Removing `beslintu-apps` leaves Brave, AnyDesk, Discord and Parsec working
- [x] `beslintu-desktop` pulls in base and apps

## Comments
- 2026-12-05: Done in 2026.12.05.4, published to testing; the live test passes.
  Two changes from the ticket text (decision 0010): Brave and AnyDesk are
  installed by the `vendor-apps` helper, because their repos don't exist until
  `beslintu-apps` is installed; and the Firefox snap is removed by that helper,
  once, after Brave is installed, not in postinst, so a machine never ends up
  without a browser. The postinst moves old hand-made Brave/AnyDesk source files
  to /var/lib/beslintu/replaced-sources/, which also covers the dev disk (ticket 06).
