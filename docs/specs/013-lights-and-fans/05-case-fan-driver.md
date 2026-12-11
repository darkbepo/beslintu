# 05: Opt-in case-fan driver (Gigabyte, MSI)

Status: in-progress
Blocked by: 03, 04
Claimed by: Claude Code · manly-nvme · 2026-12-11 08:57
Milestone: M8
Goals: G8, G2

## What
"Control case fans too…" explains the one restart with a blue screen; on
Continue installs `it87-dkms` (Gigabyte) or `nct6687d-dkms` (MSI) from
CoolerControl's repo, imports Ubuntu's DKMS signing key with `mokutil` and
password `1234`, and shows the steps before restarting. Skipped or failed:
nothing breaks, the item stays. Never prompted otherwise.

## Acceptance criteria
- [x] "Needs an extra driver" decision tested with fake DMI/hwmon trees
- [ ] Container: driver install path runs non-interactively (no MOK in a container)
- [ ] Live on the owner's desktop: driver, blue screen, case fans controllable, modes drive them

## Comments
