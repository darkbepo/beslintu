# 03: beslintu-base system tweaks

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-05 20:40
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
- [ ] Hardware support packages are Depends/Recommends of `beslintu-base`
- [ ] Apt timeouts, zram, sysctl and journald drop-ins ship in `beslintu-base`
- [ ] Container test asserts their content after fresh install
- [ ] Container test: upgrade from the previous version to the new one, no prompts, files match the new version
- [ ] Purge removes all of them

## Comments
