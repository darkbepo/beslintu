# 020: Living wallpaper

Status: done
Blocked by: None
Milestone: M15
Goals: G3, G2

## Problem Statement
The eclipse wallpaper is a still picture. The owner wants the desktop to feel
alive: the sun's corona moving, the stars in the picture twinkling, and now
and then something rare and surprising happening far away in the sky. It must
not cost noticeable battery or GPU power, and it must never get in the way:
nothing that flashes or begs for attention.

## Solution
A Beslintu GNOME Shell extension in `beslintu-look`, the living wallpaper,
that animates the default eclipse wallpaper in place. The look was settled
with the owner in a throwaway prototype (variant B, "swirling corona"), then
made livelier after the first release (round 2, example "Middle") and
stronger again after the second (round 3, tuned on the owner's own screen:
round 2 had to be looked for to be noticed):
- **Corona:** two copies of the corona's rays turn in opposite directions
  (240°/min and 144°/min), so the streamers clearly slide over each other,
  and the corona breathes (±55 % over 5 s), swelling by up to 8 % with each
  breath, so it is seen from the corner of the eye. The bright ring round the
  disc ripples outward with a soft light running round it, while the black
  disc stays black and a perfect circle.
- **Stars:** the picture's own bright stars twinkle (each its own slow
  rhythm) and swirl slowly round the sun, clockwise, every star at the same
  speed, 6 picture px a second (about 3 px/s on a 3440x1440 screen, 1-3.4
  px/s on others): the stars near the sun go round in a few minutes, the far
  ones in about an hour. They pass behind the black disc and fade
  in the corona's glare. Stars sinking behind the hills on the right rise
  again from the hills on the left, at the same distance from the sun, like
  the real night sky, so the sky never empties. Faint stars stay still.
- **Stars react to the events:**
  - Black hole: the stars round it are slowly drawn into a swirl, pulled
    inward and turned round it (the nearer, the more), brightening a little;
    a few vanish behind the shadow. As it fades they return to their paths.
  - Nova: its flash spreads outward at about 70 px/s and lights up the
    stars round it as it reaches them, nudging them outward a little.
  - Shooting star: the stars it passes flare up and fade over about a second.
  - Ship: stars seen through its exhaust wake shimmer briefly.
- **Events,** one at a time, on average every 25 s (random, 12.5–37.5 s), by weight:
  - Shooting star (3): a short streak, about 1 s, flying away from the sun.
  - Far-away ship (3): a small, dim craft (tapered hull, fins, lit faintly
    red on the sun's side, steady window lights, soft blue engine and faint
    trail) drifting across the sky in 55–80 s. Nothing on it blinks.
  - Nova (2): one of the picture's stars brightens over about 3 s, cools from
    white to pink to deep red, and a thin, irregular red shell spreads out;
    about 26 s in all.
  - Black hole (1): Interstellar-like. The stars around an empty spot bend
    first, then the shadow appears and a thin, nearly edge-on accretion disc
    lights up across it, its far side bent into a bright band over the top
    and a thinner one underneath, a thin photon ring, one side brighter,
    clumps flowing round. It fades out the same way; about 50 s in all.
  Events never cross the sun or go below the hills.
- **Costs nothing when unseen:** it stops completely when the desktop can't be
  seen (a maximized or full-screen window on that screen, the overview, the
  lock screen, a blanked screen) and when the user turns it off. On battery it
  runs at its slow rate only and rare events are fewer; with the power saver
  profile it stops.
- It only runs on Beslintu's eclipse wallpaper, or on another file holding
  the same picture (such as the owner's own version with their name on it). A
  user who chose another wallpaper sees no change.

## User Stories
1. As a Beslintu user, I want the corona to turn and breathe slowly, so that the desktop feels alive.
2. As a Beslintu user, I want the wallpaper's own stars to twinkle and drift very slowly, so that the sky feels alive without looking busy.
3. As a Beslintu user, I want the black disc to stay pure black, so that the eclipse still looks like an eclipse.
4. As a Beslintu user, I want something rare to happen now and then, so that I sometimes notice a small surprise.
5. As a Beslintu user, I want only one event at a time, so that the sky never gets busy.
6. As a Beslintu user, I want a shooting star now and then, flying away from the sun, so that it looks natural.
7. As a Beslintu user, I want a far-away ship that is dim and doesn't blink, so that it doesn't pull my eyes off my work.
8. As a Beslintu user, I want the ship to have real detail if I look closely, so that it rewards a closer look.
9. As a Beslintu user, I want a nova that brightens slowly and cools into a red shell, so that it is worth watching.
10. As a Beslintu user, I want a black hole that forms slowly and looks like the one in Interstellar, so that it feels natural and impressive.
11. As a Beslintu user, I want events to stay in the sky, never over the sun or the hills, so that the picture's shapes stay intact.
12. As a laptop user, I want the animation to cost no noticeable battery, so that I don't trade battery life for looks.
13. As a laptop user on battery, I want it to slow down and show fewer events, so that it saves even more.
14. As a user on the power saver profile, I want it to stop, so that power saver means what it says.
15. As a user working in a maximized or full-screen window, I want it to stop, so that it costs nothing while I can't see it.
16. As a gamer, I want it to stop while a full-screen game runs, so that the GPU is all the game's.
17. As a user with several screens, I want each screen to animate only while its desktop is visible, so that a maximized window on one screen stops only that screen.
18. As a user on the lock screen, I want it stopped, so that it never animates behind a hidden desktop. (The overview and workspace swipes now show it moving: decision 0072.)
19. As a user who picked another wallpaper, I want nothing to change, so that my choice is respected.
20. As a user who doesn't like it, I want to turn it off and have that stick, so that I get the still picture back.
21. As a user with desktop icons and the status card, I want the animation behind them, so that icons and cards stay on top and clickable.
22. As a user on a HiDPI or scaled screen, I want it sharp and lined up with the picture, so that nothing looks shifted or blurry.
23. As the owner, I want an update that breaks the extension to leave the still wallpaper, never a broken session, so that G2 holds.
24. As the owner, I want to be able to trigger each event on purpose for testing, so that I can check them without waiting.
25. As a Beslintu user, I want the corona to move enough that I see it, so that the sun in the middle feels alive.
26. As a Beslintu user, I want the stars to answer what happens near them, so that the events feel part of the sky.
27. As a Beslintu user, I want the sky never to empty or bunch up as the stars drift, so that it looks right after hours.

## Implementation Decisions
- **One extension, our own code,** following the status card's pattern: the
  decisions live in a pure JS module tested with gjs; the Shell part only
  reads state, places actors and moves them. On by default, added once per
  user by the look login script, so turning it off sticks.
- **Pure module (the one test seam for logic):**
  - `mode(state)`: from desktop visible per screen, overview, locked/blanked,
    on battery, power profile, enabled, wallpaper is the eclipse → per screen
    `stopped` | `slow` | `full`.
  - Frame rate: 20 fps (round 3: at 10 the drifting stars and the swelling
    corona stepped visibly); 30 fps only while a ship or shooting star is
    moving, back to 20 after. Battery: 12 fps (20 cost 0.8 W), events at
    half the rate. Never 60 fps.
  - Event scheduler with an injectable random source: one at a time, weights
    3/3/2/1, interval 0.5–1.5 × 25 s; durations and timelines (open/hold/close
    curves) for each event as plain functions of time.
  - Placement: given the screen's mapping of the picture, the sun's centre
    and radius and the hills' ridge line, returns a spot or path in the sky
    clear of the sun and above the hills, or none.
  - Star drift: a star's place at time t (its angle round the sun advanced,
    wrapped from where it sets behind the hills to where it rises at its
    distance), whether it is hidden (behind the disc, below the ridge) and
    how much the glare dims it.
  - Star reactions: for each event, a plain function of the event's time
    and a star's place giving its offset, extra brightness and whether it
    is hidden.
- **Pictures, made once by a script and committed** (like
  `scripts/make-login-eclipse`): the sky with the bright stars lifted out,
  the lifted stars as small sprites with their positions, the corona sprite
  with its soft radial fade already baked in, and the ridge line. Made from
  the same lock image as the login eclipse, so desktop, lock screen and login
  match. The prototype's star-lifting step (median filter, local maxima above
  the ridge, the brightest ~1200) is the starting point.
- **Drifting stars in the Shell:** each star's dark cell, which hides the
  star in the picture, stays where it is; only its bright cell moves. A
  bright cell near the ridge fades out over a few pixels instead of being
  clipped.
- **Drawing in the Shell:** a layer above each monitor's background actor
  and below DING and the cards, scaled like GNOME's "zoom" background.
  Corona copies, stars and events are plain actors with prebaked images,
  animated only through rotation, opacity, position and scale, so the GPU
  composites them and Mutter redraws only the areas that changed. No Cairo
  drawing per frame. The one exception is the black hole's bending of the
  stars, a small GLSL effect on a copy of the sky; if the effect can't load,
  the black hole shows without the bending.
- **Visibility:** the per-screen "desktop visible" input comes from Mutter
  (maximized or full-screen windows on that monitor's active workspace) plus
  the overview, screen shield and idle-blank signals. Battery and power
  profile come from UPower and power-profiles-daemon over D-Bus, read
  asynchronously.
- **Wallpaper check:** runs only while `picture-uri` (or `picture-uri-dark`)
  is Beslintu's eclipse wallpaper, or a file of the same size whose area
  around the sun, decoded at 1/20 size off the main thread once per file,
  matches a grey fingerprint of Beslintu's (mean difference at most 5; the
  same picture scores 1-3, the owner's older eclipses with another corona 10
  or more). It stops and removes its layer as soon as the user picks another.
- **Failure:** any error in the Shell part logs, removes the layer and leaves
  the still wallpaper; nothing runs in GDM (`session-modes: user` only).
- **A debug hook** (a D-Bus method on the extension, or a call the headless
  test's helper extension can make) starts a chosen event now; not in any UI.
- Prototype reference values (from the throwaway preview, branch
  `claude/wallpaper-prototype`, `prototypes/animated-wallpaper/`): ray swirl
  150°/min at strength 1 (two copies, the second at -0.6× speed and 0.7×
  strength), breath 0.55 over 5 s, twinkle 0.6, a star lap of 180 min at
  600 px, reactions at strength 1, events every ~25 s (round 2, example
  "Middle"; round 1 had 60°/min, 0.7, 0.35 over 7 s, still stars, 60 s).

## Testing Decisions
- Good tests check what a user would see or what it costs, not how the
  actors are arranged.
- **gjs tests of the pure module** (in the release test, like `card.js`):
  `mode()` for every combination that matters (maximized on one of two
  screens, overview, locked, battery, power saver, other wallpaper, off);
  frame rate per mode and event; scheduler order, weights over many draws
  with a seeded random source, one at a time, intervals; placement never on
  the sun or below the ridge for many random tries on several screen sizes
  (16:9, 16:10, 21:9, 3:2) and scales; drift: every star at STAR_SPEED, on screen 0.8-4 px/s,
  no star visible on the disc or below the ridge, the number of visible
  stars and their spread over the sky about the same after 1, 3 and 12
  simulated hours as at the start; reactions: zero far from an event and
  at its start and end, never a jump between frames, nothing pulled onto
  the sun or below the ridge.
- **Headless GNOME Shell** (`tests/headless-shell/run wallpaper`, prior art:
  the `clipboard` and `greeter` runs): on the eclipse wallpaper, frames change
  over 2 s on an empty desktop; opening a maximized window, the overview or
  the lock screen stops all redraws; another wallpaper shows no layer; each
  event started through the debug hook shows up in a screenshot in the sky;
  stars move between screenshots a minute apart (some px, under 40) and
  stay in the sky; stars near a black hole are moved from their paths in
  its middle and back on them after it;
  no JS errors; the black disc's pixels stay black throughout.
- **Container test:** installed with `beslintu-look`, on by default, turned
  off by the user stays off after the login script runs again.
- **Power (by hand, on this laptop, the ThinkPad, Radeon 680M):** the status
  card's power reading on an idle, uncovered desktop with the extension on vs
  off, on battery, averaged over 2 minutes: the difference must be at most
  0.5 W (0.3 W until round 3, raised by the owner for 20 fps). Also checked on the desktop PC with NVIDIA.

## Out of Scope
- Fast or swirling star motion (round 1 rejected it as too fast; the
  drift is a slow turn of the whole sky).
- Animating the lock screen or the login screen (the login eclipse stays as
  is); possible later.
- User settings for speeds, events or frame rate beyond on/off.
- Sound, and reacting to the mouse or to music.
- Other wallpapers than the eclipse (other pictures, even with the sun in the
  same place, are not animated: the corona copies would not line up).

## Further Notes
- Risk to G2: a Shell extension runs in the compositor. Kept small: no
  timers while stopped, errors remove the layer, nothing in GDM, and the
  headless test runs before every release.
- Doesn't block M13 or M14.
- Open question for the owner: the 0.3 W limit and "slow on battery, stopped
  on power saver" are proposals; change them if they feel wrong.

## Comments
- 2026-12-13: Look settled with the owner in the prototype: variant B
  (swirling corona), stars twinkling in place, ship without blinking, slow
  nova, Interstellar-like black hole, shooting star as it was. Waiting for
  the owner's approval of this spec and its test seams.
- 2026-12-13: Approved by the owner, with the 0.3 W limit. Split into
  tickets 01-07.
- 2026-12-13: The owner wants their own version (the same picture with their name)
  animated too: recognised by a fingerprint of the sun's area, not by name.
- 2026-12-13: After the first release (ticket 07, on testing) the owner
  found it too still: the corona hardly seen moving, stars too static,
  events too rare. Round 2 of the prototype showed four examples (Now, Calm,
  Middle, Lively); the owner picked Middle. This spec is updated to it:
  livelier corona, slowly drifting stars that rise and set behind the hills,
  stars reacting to events, events every ~25 s. Ticket 07 waits for it.
  Waiting for the owner's approval of these changes and their tests.
- 2026-12-14: The owner raised the limit to 0.5 W (round 3: 20 fps and the rippling ring measured 0.7 W before optimizing).
