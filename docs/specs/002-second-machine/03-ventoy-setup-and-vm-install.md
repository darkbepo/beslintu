# 03: ventoy-setup and the virtual-machine install

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-06 17:49
Milestone: M2
Goals: G2, G4

Spec: `docs/specs/002-second-machine.md`

## What to build
One command puts the Ventoy menu and answer files on the enclosure's Ventoy
partition, merging with Ventoy's existing config and never touching ISOs. Then
the family entry is proven in a QEMU virtual machine on the dev PC: once with
network, once offline during installation.

## Acceptance criteria
- [ ] `ventoy-setup` finds the Ventoy partition by label, copies the files, merges the config, leaves ISOs and other settings alone, and is safe to run again
- [ ] The Ventoy menu on the real partition shows the three choices for the Ubuntu ISO
- [ ] VM install with network: boots into Beslintu stable with `beslintu-desktop` and automatic updates on
- [ ] VM install offline: becomes Beslintu at a later online boot; the first-boot service is gone afterwards
- [ ] Disk selection in the installer shows model and size, so the right disk is easy to pick

## Comments
