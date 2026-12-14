# 01: Single tap on touchscreen PCs

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-14 22:24
Milestone: M13
Goals: G9

## What
look-setup marker look-setup-16: with a touchscreen (ID_INPUT_TOUCHSCREEN=1), set Files' click-policy to single once per user.

## Done when
- [ ] Fake udevadm/gsettings test: touchscreen → single once; none → untouched; a later double stays.
- [ ] Container check.

## Comments
