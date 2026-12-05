# 03: beslintu-base system tweaks

Status: done
Blocked by: None
Milestone: M1
Goals: G1, G2

Spec: `docs/specs/001-update-pipeline.md`

## What to build
`beslintu-base` carries the system tweaks every machine gets: apt fail-fast
timeouts, zram swap, swappiness/dirty-ratio sysctl and the 200 MB journal cap,
as drop-in files. It also pulls in the hardware support every machine wants
(firmware, CPU microcode, Mesa Vulkan/VA-API drivers, Intel media driver,
thermald, power-profiles-daemon, switcheroo-control, zram generator). Nothing
here may assume a USB disk: family machines run from internal disks. The
container test gains the upgrade path.

## Acceptance criteria
- [x] Hardware support packages are Depends/Recommends of `beslintu-base`
- [x] Apt timeouts, zram, sysctl and journald drop-ins ship in `beslintu-base`
- [x] Container test asserts their content after fresh install
- [x] Container test: upgrade from the previous version to the new one, no prompts, files match the new version
- [x] Purge removes all of them

## Comments
- 2026-12-05: Done in 2026.12.05.3, published to testing; the live test passes.
  Settings are /usr/lib drop-ins (apt timeouts in /etc), hardware packages are
  Recommends (decision 0009). The test now upgrades from the published version
  first. The old script's kdump removal and the `vainfo`/`vulkan-tools`/
  `mesa-utils` diagnostics were not carried over; see BACKLOG.
