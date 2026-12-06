# 02: Temperatures on the status card

Status: done
Blocked by: 01
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/003-desktop-card.md`

## What to build
The status card also shows CPU, GPU and system-disk temperature where the
machine reports them, refreshed every 5 s, amber and red near the part's
limit. Missing sensors give no line, so a VM shows disks only.

## Acceptance criteria
- [x] Pure module picks CPU (k10temp, coretemp, zenpower) and GPU (amdgpu, nouveau, i915, xe) sensors and their levels
- [x] gjs tests with fake hwmon trees (AMD desktop, Intel laptop, ThinkPad, VM) pass in the container test
- [x] Card shows CPU and GPU on one line, reading asynchronously every 5 s

## Comments
- 2026-12-06: Released in 2026.12.06.6. Headless shell on the ThinkPad showed
  CPU, GPU and Disk (the internal NVMe; / is on the USB enclosure, which reports
  no temperature).
- 2026-12-06: Owner review: CPU and GPU now share one line and the disk
  temperature is gone (spec updated). Released in 2026.12.06.7.
