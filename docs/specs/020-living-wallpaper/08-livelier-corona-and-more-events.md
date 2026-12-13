# 08: Livelier corona and more events

Status: done
Blocked by: None
Milestone: M15
Goals: G3

## What
Round 2, example "Middle": the corona's two copies turn at 150°/min and
-90°/min at full strength (the second at 0.7×), breathing ±55 % over 5 s;
events on average every 25 s (12.5–37.5 s), half as often on battery. Frame
rates unchanged.

## Done when
- [x] gjs tests: corona speeds, strength and breath as above; the
      scheduler's waits over a simulated hour average about 25 s (50 s on
      battery), still one event at a time.
- [x] Headless shell test: the corona's pixels change clearly more between
      the two screenshots than before; the disc stays black.
- [x] DESIGN.md updated.

## Comments
- 2026-12-13: Done. `motion.js`: corona 150°/min at strength 1, breath 0.55
  over 5 s; `EVENT_EVERY` 25 s. 134 gjs tests (waits 12.5-37.5 s averaging
  25 s; about 144 events in a simulated hour, about 72 on battery). Headless
  `run wallpaper`: the corona's square changes 17458 px between the shots at
  7 s and 10 s, against 7400 px in round 1 (the run now requires more than
  13000); everything else still passes.
