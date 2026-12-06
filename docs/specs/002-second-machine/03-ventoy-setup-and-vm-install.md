# 03: ventoy-setup and the virtual-machine install

Status: done
Blocked by: None
Milestone: M2
Goals: G2, G4

Spec: `docs/specs/002-second-machine.md`

## What to build
One command puts the Ventoy menu and answer files on the enclosure's Ventoy
partition, merging with Ventoy's existing config and never touching ISOs. Then
the family entry is proven in a QEMU virtual machine on the dev PC: once with
network, once offline during installation.

## Acceptance criteria
- [x] `ventoy-setup` finds the Ventoy partition by label, copies the files, merges the config, leaves ISOs and other settings alone, and is safe to run again
- [x] The Ventoy menu on the real partition shows the three choices for the Ubuntu ISO
- [x] VM install with network: boots into Beslintu stable with `beslintu-desktop` and automatic updates on
- [x] VM install offline: becomes Beslintu at a later online boot; the first-boot service is gone afterwards
- [x] Disk selection in the installer shows model and size, so the right disk is easy to pick

## Comments
- 2026-12-06: VM with network: installed with the family answer file, booted
  into beslintu-desktop 2026.12.06.2 on stable, automatic updates on, Brave,
  AnyDesk, Discord, Parsec and codecs installed, first-boot service already gone.
  VM offline during install: plain Ubuntu at first boot; the first-boot service
  failed (stale package lists, fixed in the bootstrap), retried after 5 minutes
  and made it beslintu-desktop 2026.12.06.3 on stable, then removed itself.
- The enclosure itself, booted read-only in a VM, shows the three choices in
  Ventoy's menu and the family entry reaches the installer with the answer file.
- Risk: the drive picker lists every disk with size and model but preselects the
  first one (`sda`), which on a machine with an NVMe internal disk is the
  enclosure. Choose the internal drive by model and size. Logged in the backlog.
