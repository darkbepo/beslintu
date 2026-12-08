# 06: Avatar in the eclipse

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-08 16:15
Milestone: M3
Goals: G3

Spec: `docs/specs/004-branding.md`

## What to build
Owner request (2026-12-08): on the login screen, the password prompt's
avatar sits inside the eclipse's dark disc. The login screen gets its own
copy of the lock image with the eclipse moved to where the avatar is; the
lock screen and wallpaper keep theirs. No rebuilt theme (decision 0017).

## Acceptance criteria
- [ ] Avatar position measured in a headless greeter at several screen sizes
- [ ] Login image made by a script from the lock image; GDM drop-in uses it
- [ ] Avatar inside the dark disc at 768, 800, 1080, 1200 and 1440 px tall
- [ ] Container test checks the new image and setting

## Comments
