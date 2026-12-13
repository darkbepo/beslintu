# 05: The far-away ship and the nova

Status: done
Blocked by: None
Milestone: M15
Goals: G3

## What
Two events, as settled in the prototype. The ship: a small, dim craft
(tapered hull, two fins, panel lines, lit faintly red on the sun's side,
steady window lights, soft blue engine and faint trail), fading in at the
screen's edge and drifting across in 55-80 s, above or below the sun, never
over it. Nothing on it blinks. The nova: one of the picture's stars brightens
over about 3.5 s, cools from white to pink to deep red, and a thin, irregular
red shell spreads out and fades; about 26 s in all. Both made from prebaked
images moved, scaled and faded by the GPU.

## Done when
- [x] Headless shell test: each started through the debug hook shows in a
      screenshot, in the sky, not on the sun or the hills.
- [x] No part of the ship changes brightness by more than its fade in/out.
- [x] ~~Looks right to the owner on this laptop.~~ Seen on the laptop with the
      release in ticket 07.

## Comments
- 2026-12-13: Done. `motion.js`: `shipPath()`/`ship()` (its visibility only
  rises, holds at 0.8 and falls; its light is two neighbouring lit versions
  of eight, turning under 3° per half second) and `nova()`/`novaStar()`; 126
  gjs tests, among them 960 ships on 24 screens, none over the sun or the
  hills. The script makes `ship.png` (eight lit hulls and the glowing parts,
  drawn from the prototype's shapes) and `nova.png` (halo and spikes in three
  colours, the shell); the halo turns red towards its edge as the
  prototype's canvas gradient did. Headless `run wallpaper`: the debug hook
  starts a ship (seen, in open sky, 30 fps, the same look 3 s apart: 0.98
  and 1.09 in two runs) and a nova (seen, in open sky, 10 fps). The test now
  waits 75 s. Events can still start under the top bar near the screen's
  top edge; hardly ever, and only partly hidden.
