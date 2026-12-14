# 01: The handheld helper on a fake driver

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-14 14:14
Milestone: M14
Goals: G10, G2

## What
`handheld` (root) reads and writes the Ally's driver attributes (asus-armoury firmware attributes `ppt_pl1_spl`, `ppt_pl2_sppt`, `ppt_pl3_fppt`, `apu_mem`; the `asus_custom_fan_curve` hwmon; cpufreq boost) through a root directory tests can replace. Subcommands: status (JSON, also written under /run), manual on|off, limit battery|plugged WATTS, fan-curve POINTS, boost on|off, gpu-memory SIZE, reapply. Manual switches to the performance profile and writes the limits for the current power source and the curve; limits are clamped to the driver's range, the curve reaches 100 % by 85 °C, a failed curve write turns the firmware curve back on, and reapply does nothing outside Manual.

## Done when
- [ ] A test against a fake driver covers clamping, battery vs plugged-in limits, the 85 °C cap, falling back to the firmware curve, reapply outside Manual, GPU memory pending until restart, and the status output.

## Comments
