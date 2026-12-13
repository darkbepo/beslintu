# 03: The picture's own stars twinkle

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-13 21:53
Milestone: M15
Goals: G3

## What
The lifted stars are drawn back at their own places from their sprites and
twinkle, each with its own slow rhythm (strength 0.6 from the prototype),
updated at the corona's rate. Stars fade out in the corona's glare and never
show over the black disc. Faint stars stay part of the still sky. Stars never
move.

## Done when
- [ ] At t=0 the sky matches the still wallpaper (screenshot diff).
- [ ] Headless shell test: over 3 s star pixels change brightness but no
      star changes position; the disc stays black.
- [ ] Looks right to the owner on this laptop.

## Comments
