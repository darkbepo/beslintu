# 06: Avatar in the eclipse

Status: wontfix
Blocked by: None
Milestone: M3
Goals: G3

Spec: `docs/specs/004-branding.md`

## What to build
Owner request (2026-12-08): on the login screen, the password prompt's
avatar sits inside the eclipse's dark disc. The login screen gets its own
copy of the lock image with the eclipse moved to where the avatar is; the
lock screen and wallpaper keep theirs. No rebuilt theme (decision 0017).

## Acceptance criteria
- [x] Avatar position measured in a headless greeter at several screen sizes
- [x] Login image made by a script from the lock image; GDM drop-in uses it
- [x] Avatar inside the dark disc at 768, 800, 1080, 1200 and 1440 px tall
- [x] Container test checks the new image and setting

## Comments
- 2026-12-08 (Claude Code): Measured with `tests/headless-shell/greeter`:
  the prompt avatar is 160 px and its centre is always 95 px above the
  screen's middle (768, 800, 1080, 1200, 1440 px tall). The lock image's sun
  is at 30% of the height. `scripts/make-login-background` puts it at 40% and
  makes the image 2500 px tall (sky above the corona stretched, the lowest
  hills cropped), so the disc is a little bigger. Result: centred on
  1080, ~25 px low on 1200, ~18 px high on 768 where the disc is barely
  bigger than the avatar; inside the disc everywhere. The user list (small
  avatar at the left of a wide button) sits across the eclipse, which looks
  fine. Not seen yet on the real GDM; the next release and a logout show it.
- 2026-12-08 (Claude Code): The owner found the result awful (off-centre,
  too much black, name on the glow). Replaced by spec 006, which draws the
  eclipse behind the avatar with a login screen extension.
