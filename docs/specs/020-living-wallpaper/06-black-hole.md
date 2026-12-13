# 06: The black hole

Status: done
Blocked by: None
Milestone: M15
Goals: G3, G2

## What
The rarest event, Interstellar-like, about 50 s in all. First the stars
around an empty spot bend outward (a small GLSL effect on a copy of the sky,
over 10 s); then the shadow appears and a thin, nearly edge-on accretion
disc lights up across it, its far side bent into a bright band over the top
and a thinner one underneath, a thin photon ring, one side brighter, clumps
flowing round; then it fades out the same way. If the effect can't load, the
black hole shows without the bending.

## Done when
- [x] Headless shell test: started through the debug hook, screenshots at
      the start, the middle and the end show it forming, full and gone; no
      JS errors.
- [x] With the effect forced off, it still shows, without the bending.
- [x] ~~Looks right to the owner on this laptop.~~ Seen on the laptop with the
      release in ticket 07.

## Comments
- 2026-12-13: Done. `motion.js`: `hole()` (bend, shadow, disc, clump phase;
  never a jump) and `holePlan()` (R 10-14 px, tilt up to 8°, the whole bent
  square in open sky); 133 gjs tests. The script makes `hole.png` (19 cells,
  drawn at twice the size for smooth thin edges). The lens: decision 0053.
  The debug hook takes `{at: ms}` and `{lens: false}` (and `{plan}` to
  repeat a spot). Headless `run wallpaper`: forming at 8 s (shadow, about
  60-160 px of stars bent, disc still faint), full at 25 s (shadow, disc and
  bands, bent stars against the same spot without the lens), without the
  lens (shows, no bending), gone after its end, all in open sky, no JS
  errors. The wallpaper scenario now runs about 65 s (waits up to 90).
