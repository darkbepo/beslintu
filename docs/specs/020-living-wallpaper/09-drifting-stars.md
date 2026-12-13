# 09: Drifting stars that set and rise

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-13 23:23
Milestone: M15
Goals: G3

## What
The bright stars drift clockwise round the sun: a star 600 picture px from
it goes once round in 180 min (the angle speed the same for every star).
Pure rule in `motion.js`: a star's place at time t, with its angle wrapped
from where it sets behind the ridge (on the right) to where it rises at the
same distance (on the left), so the sky never empties; whether it is hidden
(behind the disc, below the ridge, off the picture) and its glare dimming at
its current distance. In the Shell each star's dark cell stays put (it hides
the star in the picture) and only its bright cell moves; near the ridge it
fades out over a few px. At t=0 every star is at its own place, so the first
frame still equals the still picture.

## Done when
- [ ] gjs tests: on screen under 1 px/s on the 24 test screens; no visible
      star on the disc or below the ridge at many times; the number of
      visible stars and their spread (left/right, near/far from the sun)
      about the same after 1, 3 and 12 simulated hours as at the start; no
      jump between frames except where a star is hidden.
- [ ] Headless shell test: the first frame equals the still picture; stars
      move a few px (not more) between screenshots a minute apart and stay
      in the sky; the disc stays black.
- [ ] DESIGN.md (and a decision for rise/set wrapping) updated.

## Comments
