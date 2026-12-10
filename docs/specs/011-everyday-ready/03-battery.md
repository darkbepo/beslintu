# 03: Battery care

Status: done
Blocked by: None
Milestone: M6
Goals: G6, G2

Spec: `docs/specs/011-everyday-ready.md`

## What to build
A boot-time step in `beslintu-base` turns on UPower's charge threshold once
per battery where UPower reports it supported. GNOME's Settings > Power
switch changes the same setting, so a user who turns it off stays off.

## Acceptance criteria
- [x] Container test (fake UPower on a private system bus): turned on once for a supported battery; never for an unsupported one; not turned on again after the user turned it off
- [ ] Owner, after the release: this laptop stops charging at 80%, and Settings > Power can switch it off

## Comments
- 2026-12-10: This ThinkPad's BAT0 reports ChargeThresholdSupported (UPower
  1.91.1, end threshold 80). Owner check after the update and a restart:
  Settings > Power shows the battery protection switch on; the battery stops
  at 80% while plugged in.
