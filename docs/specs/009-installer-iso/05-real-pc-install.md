# 05: Owner installs a real family PC

Status: done
Blocked by: None
Milestone: M4
Goals: G4

Spec: `docs/specs/009-installer-iso.md`

## What to build
The owner installs one real family PC from the ISO; M4 is done when it
reaches the Beslintu desktop with the apps and updates itself.

## Acceptance criteria
- [x] Real PC installed from the ISO, Beslintu desktop, apps present
- [x] M4 marked done

## Comments
- 2026-12-09: started from the Ventoy enclosure, the installer's "Erase disk"
  page pre-selects the enclosure (sda, the dev disk), not the PC's own disk:
  under Ventoy the boot medium is `/dev/mapper/ventoy`, so the installer
  doesn't know to hide it. Next → Install there would wipe the dev disk.
  Written to a USB stick, the ISO is the boot medium and is hidden as usual.
  How the owner installs the real PC is the owner's call.
- 2026-12-09: the owner installs from the enclosure and switches the drive
  to the PC's own disk on "Choose where to install" (README and
  `ventoy/README.md` say so).
- 2026-12-17: the owner has installed Beslintu from the ISO on real PCs several times; they reach the desktop and update themselves (this laptop updated to 2026.12.17.4 today).
