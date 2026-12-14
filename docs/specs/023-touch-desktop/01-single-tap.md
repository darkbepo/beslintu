# 01: Single tap on touchscreen PCs

Status: done
Blocked by: None
Milestone: M13
Goals: G9

## What
look-setup marker look-setup-16: with a touchscreen (ID_INPUT_TOUCHSCREEN=1), set Files' click-policy to single once per user.

## Done when
- [x] Fake udevadm/gsettings test: touchscreen → single once; none → untouched; a later double stays.
- [x] Container check.

## Comments
- 2026-12-14: Done. look-setup-16 sets click-policy 'single' once where udev reports ID_INPUT_TOUCHSCREEN=1 (the Ally: 3 devices; this PC: none). Container checks: none untouched, touchscreen single, a later double stays.
