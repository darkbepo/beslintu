# 02: Login screen

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-06 23:38
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/004-branding.md`

## What to build
The login screen shows the eclipse lock-screen image behind the user list,
the Beslintu logo below it, dark style and red accent. First prove which
mechanism GNOME Shell 50 on Ubuntu 26.04 supports for the greeter
background, then build it so Yaru updates never leave it stale.

## Acceptance criteria
- [ ] Mechanism proven in a VM or headless greeter (noted in Comments)
- [ ] GDM dconf drop-in: logo, accent, dark style
- [ ] Greeter background is the eclipse image; survives a Yaru update
- [ ] Removing beslintu-look restores Ubuntu's login screen
- [ ] Container test checks the drop-in and background setup

## Comments
