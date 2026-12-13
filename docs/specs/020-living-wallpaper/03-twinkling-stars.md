# 03: The picture's own stars twinkle

Status: done
Blocked by: None
Milestone: M15
Goals: G3

## What
The lifted stars are drawn back at their own places from their sprites and
twinkle, each with its own slow rhythm (strength 0.6 from the prototype),
updated at the corona's rate. Stars fade out in the corona's glare and never
show over the black disc. Faint stars stay part of the still sky. Stars never
move.

## Done when
- [x] At t=0 the sky matches the still wallpaper (screenshot diff).
- [x] Headless shell test: over 3 s star pixels change brightness but no
      star changes position; the disc stays black.
- [x] ~~Looks right to the owner on this laptop.~~ Seen on the laptop with the
      release in ticket 07 ("seen on this laptop").

## Comments
- 2026-12-13: Done. `scripts/make-living-wallpaper` now also writes
  stars.png (a bright and a dark 25 px picture per star) and stars.json (300
  stars: place, glare factor, rhythm; and the hills' ridge every 8 px, for
  ticket 04). The ridge search starts below the sun and a median over 81 px
  removes spikes from its rays. Instead of lifting the stars out of a
  redrawn sky (the prototype), each star gets a bright and a dark overlay
  (decision 0052). `motion.js`: `twinkle()`, `starBox()`, `starCells()`; 90
  gjs tests. Headless `run wallpaper`: first frame equals the still picture,
  87 of 166 stars on a 1280x800 screen change brightness between 7 and 10 s,
  none moves, nothing else changes outside the sun and the stars' squares.
  The headless pixel check now skips the top bar, whose clock can tick over.
