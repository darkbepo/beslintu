# 04: Rare events, starting with the shooting star

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-13 22:07
Milestone: M15
Goals: G3, G2

## What
The pure module gets the event scheduler (one at a time, weights ship 3,
shooting star 3, nova 2, black hole 1, interval 0.5-1.5 x 60 s, injectable
random source, half as often in `slow` mode) and placement (a spot or path in
the sky clear of the sun, above the ridge line, for any screen mapping). The
frame rate goes to 30 fps only while a ship or shooting star moves. The
shooting star is drawn as in the prototype: a short streak, about 1 s, flying
away from the sun. A debug hook starts a chosen event now, for the tests and
the owner; not in any UI. Until tickets 05 and 06 land, the scheduler picks
only the events that exist.

## Done when
- [ ] gjs tests: one at a time; weights over many seeded draws; intervals;
      placement never on the sun or below the ridge on 16:9, 16:10, 21:9 and
      3:2 screens at scales 1, 1.25, 1.5 and 2.
- [ ] Headless shell test: the debug hook starts a shooting star and a
      screenshot shows it in the sky; the frame rate returns to 10 fps after.
- [ ] No events while `stopped`.

## Comments
