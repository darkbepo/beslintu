# 04: Ventoy route and docs

Status: done
Blocked by: None
Milestone: M4
Goals: G4

Spec: `docs/specs/009-installer-iso.md`

## What to build
`beslintu-main.yaml` leaves Ventoy's menu; the stock ISO offers only
`beslintu-dev.yaml`; the Beslintu ISO boots from Ventoy with no auto-install
menu. README, `ventoy/README.md`, DESIGN and HANDOFF describe the new route.

## Acceptance criteria
- [x] `scripts/ventoy-setup` and its test updated
- [x] Beslintu ISO boots from Ventoy without the auto-install menu
- [x] Docs describe the route

## Comments
- 2026-12-09: checked on the dev disk itself, booted in the VM through a
  throwaway write layer (`~/.cache/beslintu-vm/run-ventoy.sh /dev/sda`).
  Ventoy's 3-second default started the disk's own Beslintu (F6 entry).
  After Esc, the ISO list has `beslintu-26.04.1-amd64.iso` first; it opens
  with no auto-install menu, shows the "Install Beslintu" boot menu and the
  branded live session, and `/cdrom` (via `/dev/mapper/ventoy`) holds the
  answer file and the packages; the installer skipped to the disk page.
  `scripts/build-iso` copied the ISO onto the partition (identical), and
  `scripts/ventoy-setup` removed the old family answer file and menu entry.
- Found: started from the enclosure, the installer pre-selects the
  enclosure's own disk as the target (it can't see that Ventoy is the boot
  medium). The same was true for the old Ventoy answer-file route. Carried
  to ticket 05.
