# 03: Battery care

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-10 00:45
Milestone: M6
Goals: G6, G2

Spec: `docs/specs/011-everyday-ready.md`

## What to build
A boot-time step in `beslintu-base` turns on UPower's charge threshold once
per battery where UPower reports it supported. GNOME's Settings > Power
switch changes the same setting, so a user who turns it off stays off.

## Acceptance criteria
- [ ] Container test (fake UPower on a private system bus): turned on once for a supported battery; never for an unsupported one; not turned on again after the user turned it off
- [ ] Owner: this laptop stops charging at 80%, and Settings > Power can switch it off
