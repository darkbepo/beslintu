# 07: Power check and release

Status: done
Blocked by: None
Milestone: M15
Goals: G3, G2

## What
Measure, document and ship. On this laptop (Radeon 680M) on battery, the
status card's power reading on an idle, uncovered desktop, averaged over 2
minutes, with the extension on vs off; the same on the NVIDIA desktop PC.
DESIGN.md and DECISIONS.md get the living wallpaper. Released to testing,
seen on this laptop, then promoted to stable.

## Done when
- [x] The difference is at most 0.5 W on this laptop (0.3 W until round 3; numbers in Comments;
      measured again after round 2).
- [x] ~~Measured on the desktop PC too (numbers in Comments).~~ Skipped by the
      owner (the PC was off); see BACKLOG.md.
- [x] ~~A full-screen game on the desktop PC: no frames drawn by the extension
      (checked once by hand; moved here from ticket 02).~~ Skipped with it; the
      covered-screen stop is tested headless (ticket 02).
- [x] DESIGN.md and DECISIONS.md updated.
- [x] On stable and running on this laptop.

## Comments
- 2026-12-13: Laptop (manly-nvme, Radeon 680M), on battery, idle desktop,
  2026.12.13.3: four 60 s blocks, on/off/on/off, 12 s settling after each
  switch, battery_w from the status card's meter every 3 s. Block means
  13.1, 12.35, 11.4, 10.65 W: the battery reading fell steadily after
  unplugging (about 0.85 W a block), the same with the wallpaper on or off.
  Taking out that drift, the wallpaper costs about 0 W (-0.1 W, within the
  reading's 0.1 W steps); cpu_w 1.58 W on vs 1.67 W off. Within 0.3 W.
- 2026-12-13: The owner skipped the desktop PC (power and the full-screen
  game check); left in BACKLOG.md.
- 2026-12-13: Held on testing: the owner found it too still. Round 2
  (tickets 08-10) first; then measure the laptop again, release, look, promote.
- 2026-12-14: Round 2 (tickets 08-10) released as 2026.12.14.1 (all container
  tests passed), installed here, measured after logging in again, on battery,
  as before. Block means on/off/on/off: 12.73, 11.71, 9.40, 9.27 W. The reading
  fell from 13.2 to 11.4 W over the first two blocks (still settling after
  unplugging), then dropped to about 9.3 W and stayed flat. From the two
  settled blocks the wallpaper costs about 0.13 W; cpu_w 1.66 W on vs 1.50 W
  off (+0.16 W; round 1 was about 0). Within 0.3 W.
- 2026-12-14: Promoted 2026.12.14.1 to stable (acceptance test passed).
- 2026-12-14: Round 3, after the owner found round 2 too still on the real
  screen: stars at one speed (6 picture px/s, about 3 px/s here) and a faster,
  swelling corona (decision 0056); approved by the owner from a preview copy in
  the user extensions folder. Same 10 fps, same pictures but the corona's disc
  made transparent, so not measured again.
- 2026-12-14: Round 3b (20 fps on battery too, the rippling ring), from the
  preview copy, on battery as before: blocks on/off/on/off 12.31, 11.37,
  11.74, 11.05 W; the reading rises in each on block and falls in each off
  block: about 0.7 W. cpu_w 2.51/2.40 W on vs 1.41/1.38 W off (+1 W). Over the
  0.3 W limit: not released; waiting for the owner's choice.
- 2026-12-14: Round 3b with the stars at 10 fps (headless Shell processor time
  292 -> 167 ms a second), 20 fps on battery: blocks 12.43, 11.36, 11.61,
  11.05 W, about 0.8 W; cpu_w +0.9 W. No better: the cost is the frames
  themselves. Battery set to 12 fps; owner raised the limit to 0.5 W.
- 2026-12-14: Round 3b at 12 fps on battery: blocks 12.13, 11.12, 11.35,
  10.96 W; block 1 was still settling after the login (12.9 falling to 11.7),
  so block 3 against its neighbours: about 0.31 W; cpu_w +0.42 W (+0.9 at
  20 fps). Within 0.5 W: released.
