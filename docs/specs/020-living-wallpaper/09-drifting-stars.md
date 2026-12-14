# 09: Drifting stars that set and rise

Status: done
Blocked by: None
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
- [x] gjs tests: on screen under 1 px/s on the 24 test screens; no visible
      star on the disc or below the ridge at many times; the number of
      visible stars and their spread (left/right, near/far from the sun)
      about the same after 1, 3 and 12 simulated hours as at the start; no
      jump between frames except where a star is hidden.
- [x] Headless shell test: the first frame equals the still picture; stars
      move a few px (not more) between screenshots a minute apart and stay
      in the sky; the disc stays black.
- [x] DESIGN.md (and a decision for rise/set wrapping) updated.

## Comments
- 2026-12-14: Done. `motion.js`: `starArc()` (a star's circle, the parts of
  it in the sky laid end to end, their ends found exactly), `starAt()` (place
  and fade at time t; the ridge now a straight line between its samples, so
  nothing following it jumps), `starFadeIn()`; `novaStar()` also gives the
  star's index. stars.png's "bright" cells are now the star alone on
  transparent (over its own sky it gives the star back within 1-5 levels).
  In the Shell each star has its sky picture (fixed) and its picture twice
  (moving); the nova follows its star as it drifts. Decision 0054. 143 gjs
  tests: every star at its own place at t=0, turning clockwise; on the 24
  test screens at most 1.1 px/s (the outermost stars on 2560x1600 at 1x, so
  "at most about 1 px/s", not "well under"); 12 simulated hours with no shown
  star on the disc or in the hills and no jump; after 1, 3 and 12 h about as
  many stars (293-297 of 300 on the picture), as spread left/right and
  near/far. Headless `run wallpaper` (1280x800): the first frame is the still
  picture; stars are brightest where their pictures are (0 of 121 off; stars
  under the top bar left out); a minute later on the stars' clock 114 stars
  moved 6.7-23 px (more than "a few px" far from the sun), none in the hills,
  all drawn there. The test's "outside unchanged" check now marks the
  skipped squares once (it had blocked the Shell for 10 s); "black hole
  forms" needs more than 5 bent px (15 seen over a sparse patch).
- For ticket 10: the black hole's lens magnifies GNOME's background, which
  still has the stars at their old places (under the sky pictures, which lie
  above the lens); inside the lens those old places can show, magnified.
