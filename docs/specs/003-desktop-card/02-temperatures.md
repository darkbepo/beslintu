# 02: Temperatures on the status card

Status: in-progress
Blocked by: 01
Claimed by: Claude Code · manly-nvme · 2026-12-06 21:58
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/003-desktop-card.md`

## What to build
The status card also shows CPU, GPU and system-disk temperature where the
machine reports them, refreshed every 5 s, amber and red near the part's
limit. Missing sensors give no line, so a VM shows disks only.

## Acceptance criteria
- [ ] Pure module picks CPU (k10temp, coretemp, zenpower), GPU (amdgpu, nouveau, i915, xe) and system-disk (nvme, drivetemp) sensors and their levels
- [ ] gjs tests with fake hwmon trees (AMD desktop, Intel laptop, ThinkPad, VM) pass in the container test
- [ ] Card shows the temperature lines, reading asynchronously every 5 s

## Comments
