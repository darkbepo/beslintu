# 04: Reserve laptop: first real client and the 24-hour test

Status: done
Blocked by: None
Milestone: M2
Goals: G1, G2, G4

Spec: `docs/specs/002-second-machine.md`

## What to build
The owner's reserve laptop is installed from the enclosure's Ventoy menu with
the family entry. With tickets 01-03 promoted to stable, the owner releases and
promotes a small visible change on the dev disk (desktop PC). Without anyone
opening Software Updater, the change reaches the laptop within 24 hours.

## Acceptance criteria
- [x] Tickets 01-03 promoted to stable
- [x] Reserve laptop installed from the Ventoy family entry; it boots into Beslintu stable with `beslintu-desktop`
- [x] A small visible change is released and promoted from the dev disk
- [x] Within 24 hours, with no clicks, the laptop has the new version (checked over AnyDesk or at the laptop)
- [x] The laptop still boots and logs in normally afterwards (G2)
- [x] M2 marked done in `docs/MILESTONES.md`

## Comments
- M1's remaining check (boot the dev disk on a second machine) can be done on this laptop the same day.
- 2026-12-06: The first client turned out to be the desktop PC, installed from
  the beslintu-main entry; the dev disk moved to the laptop. The 24-hour test
  runs on the desktop PC.
- 2026-12-06 23:10: The status card (2026.12.06.7) was promoted to stable as
  the visible change. The desktop PC is on and in use; check by 2026-12-07
  23:10 that it runs .7 and shows the card without anyone clicking.
- 2026-12-07 (Claude Code): The owner reports the desktop PC ran smoothly all
  day on the update it got by itself. M2 done.
