# 10: Stars react to the events

Status: done
Blocked by: None
Milestone: M15
Goals: G3

## What
Pure rules in `motion.js`, per event, from the event's time and a star's
drifted place, giving an offset, extra brightness and whether it is hidden
(strength 1, the prototype's round 2 values):
- Black hole: within 3 L the stars are drawn into a swirl, pulled inward
  and turned round it (the nearer, the more), slightly brighter; hidden
  inside the shadow; back on their paths as space unbends.
- Nova: a wave of light spreading at 70 px/s from 2.5 s brightens the stars
  it reaches (fading with distance) and nudges them outward.
- Shooting star: stars within 16 px of its path flare as the head passes
  and fade over about a second (the event lasts 0.9 s longer for it).
- Ship: stars in its exhaust wake (120 px behind it) shimmer slightly.
The Shell applies them to the stars' bright cells (brightness above full as
a little larger scale). The frame rate stays 10 fps (30 while a ship or
shooting star moves).

## Done when
- [x] gjs tests: no effect far from an event, at its start or after its end;
      never a jump between 100 ms frames; no star pushed onto the sun or
      below the ridge.
- [x] Headless shell test: stars near a black hole are off their paths in
      its middle and back on them after it; stars round a nova brighten
      after its flash; no JS errors.
- [x] DESIGN.md updated.

## Comments
- 2026-12-14: Done. `reaction()` and `reactionIn()` in `motion.js` (the prototype's
  rules, fixed so that each is 0 at the event's start: the prototype's nova and
  shooting star lit stars at once). The Shell moves, lights, grows and hides the
  star pictures of the screen the event plays on. The black hole's lens holds
  the stars' sky pictures too, so the old star places no longer show in it.
  Decision 0055. gjs: 48 events on 4 screens, 4559 stars; nothing at the start
  and end or far away, at most 1.8 px and 0.9 light per 100 ms, smooth for a
  drifting star, none on the sun or in the hills (161 tests). Headless: 23-53
  stars round a black hole off their paths in its middle, none after it; 62-94
  stars lit round a nova. The shooting star stays 0.9 s longer (at 30 fps).
