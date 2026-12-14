# 06: Check on the Ally

Status: ready-for-agent
Blocked by: 02, 03, 04, 05
Milestone: M14
Goals: G10, G2

## What
On `ssh ally`, after release and promote: the watts of GNOME's three modes on battery and plugged in compared with Armoury Crate's; Manual's limits and fan curve take effect (watts drawn, fan speed); limits survive sleep and charger changes; both buttons pressed for real; GPU memory after a restart.

## Done when
- [ ] All of the above seen on the Ally, with numbers in the comments.

## Comments
- 2026-12-14: Driver ranges (RC71L, BIOS 343): plugged in SPL 7-30 (default 30), SPPT 15-43, FPPT 15-53; on battery SPL 7-25 (default 15), SPPT 15-30 (20), FPPT 15-35 (25). The driver shows only the source in use and resets to its defaults on charger change. Plugged in, GNOME's three modes set platform_profile quiet/balanced/performance but the readable limits stay 30/43/53 in all three: whether the firmware limits power internally needs a power-draw measurement under load (next). Battery numbers still to read.
- 2026-12-14: Updated to 2026.12.14.10 and logged out and in: both buttons pressed for real and work (Armoury Crate opens and closes Ally Control Center; Command Center opens and closes Quick Settings). No extension errors in the journal. Still to do: watts per mode on battery and under load, Manual's limits and fan curve in effect, sleep and charger changes, GPU memory after a restart.
