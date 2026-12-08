# 01: Eclipse on the prompt avatar

Status: done
Blocked by: None
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/006-login-eclipse.md`

## What to build
`scripts/make-login-eclipse` splits the lock image into a sun-free sky and
an eclipse sprite. The `login-eclipse@beslintu.github.io` extension in
beslintu-look paints the sky and keeps the sprite on the password prompt's
avatar (fades in and out, hidden on the user list), plus a text shadow on
the name. The GDM drop-in switches it on for the greeter.

## Acceptance criteria
- [x] Script makes the sky image and the sprite (with its centre and radius)
- [x] Extension places the disc within 1 px of the avatar centre, radius = avatar radius - 1
- [x] Hidden on the user list, fades in on the prompt
- [x] GDM drop-in enables it; the background setting stays the lock image
- [x] Greeter test checks the above at 1366x768, 1920x1080, 1920x1200, 2560x1440

## Comments
- 2026-12-08 (Claude Code): Greeter test at 1366x768, 1920x1080, 1920x1200
  and 2560x1440: hidden on the list; on the prompt the disc centre is 0.1 px
  from the avatar's, radius 79.1 against the avatar's 80.
