# 08: Livelier corona and more events

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-13 23:17
Milestone: M15
Goals: G3

## What
Round 2, example "Middle": the corona's two copies turn at 150°/min and
-90°/min at full strength (the second at 0.7×), breathing ±55 % over 5 s;
events on average every 25 s (12.5–37.5 s), half as often on battery. Frame
rates unchanged.

## Done when
- [ ] gjs tests: corona speeds, strength and breath as above; the
      scheduler's waits over a simulated hour average about 25 s (50 s on
      battery), still one event at a time.
- [ ] Headless shell test: the corona's pixels change clearly more between
      the two screenshots than before; the disc stays black.
- [ ] DESIGN.md updated.

## Comments
