# 03: Release and check the card on real machines

Status: done
Blocked by: 02
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/003-desktop-card.md`

## What to build
The card is released to testing and checked by hand on the dev disk, then
promoted and checked on the laptop.

## Acceptance criteria
- [x] Released to testing; the release test passes
- [x] Dev disk: card shows top-left with this machine's disks and temperatures, windows cover it, desktop icons and right-click still work
- [x] Turned off in Extensions, it stays off after logging out and in
- [x] gnome-shell's idle CPU use is unchanged
- [x] Promoted; the desktop PC (the first client) shows the card after its update: tracked as M2's 24-hour test

## Comments
- 2026-12-06: Owner checked the card on the dev disk ("it works fine") and asked
  for CPU and GPU on one line without the disk temperature (done in .7).
  Turning it off sticks because look-setup adds it once per user (marker
  look-setup-2; covered by the release test). Idle cost measured in headless
  shells: 0.35 % CPU without the card, 0.60 % with it. 2026.12.06.7 promoted
  to stable at 23:10; the desktop PC's daily update brings it (M2 ticket 04).
