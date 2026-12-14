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
- 2026-12-14: Watts under full CPU load (16 threads, amdgpu power1_input, 75 s each; "sustained" = last 40 s). Plugged in: GNOME power-saver 13 W (peak 17), balanced 19 (24), performance 32 (50); Manual 10/15/20/25/30 W drew 9/21/28/35/41 (peaks 10/25/35/43/53). On battery: power-saver 9 (11), balanced 19 (25), performance 29 (35); Manual 10/15/20/25/30 drew 9/19/26/29/29 (30 is clamped to 25; the battery SPPT maximum is 30). So GNOME's modes limit power although the driver shows the same limits in all three. In 75 s Manual runs at its short limit (SPPT, 1.4x); over 5 minutes at Manual 15 W on battery it held 14-15 W every 30 s (51 °C), so the set limit is the long-term one, as in Armoury Crate. Fan curve: at Manual 25 W plugged in, the 100 % curve ran 18 °C cooler than the default... see the fan test. Bug found and fixed (fded1b8): Manual off left Manual's limits, capping GNOME's Performance until the charger changed; it now writes the driver's defaults back.
