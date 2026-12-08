# 01: Eclipse on the prompt avatar

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-08 20:30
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
- [ ] Script makes the sky image and the sprite (with its centre and radius)
- [ ] Extension places the disc within 1 px of the avatar centre, radius = avatar radius - 1
- [ ] Hidden on the user list, fades in on the prompt
- [ ] GDM drop-in enables it; the background setting stays the lock image
- [ ] Greeter test checks the above at 1366x768, 1920x1080, 1920x1200, 2560x1440

## Comments
