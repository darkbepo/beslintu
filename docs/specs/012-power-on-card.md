# 012: Power use on the status card

Status: in-progress
Blocked by: None
Milestone: M7
Goals: G7, G2

## Problem Statement
The owner wants to see at a glance how much power each Beslintu PC uses,
idle and under load (a game, a build), without a wall meter. The sensors a
PC has measure the CPU and the graphics card well; the rest (board, RAM,
disks, fans, screen, power supply loss) can only be estimated, except on a
laptop running on battery, where the battery reports the whole machine.

## Solution
A **Power** row on the status card (spec 003), on every Beslintu PC, under
the temperatures:

```
Power  ≈ 68 W          CPU 12 W · GPU 24 W
```
(One line since 2026-12-11; first released as two lines.)

- The big number is the whole PC. `≈` marks an estimate: CPU + graphics +
  a fixed allowance for the rest. On a laptop running on battery the number
  is the battery's own discharge rate, measured, so it has no `≈` and the
  line under it ends with `· battery`.
- The parts line lists what was actually measured. A part with no sensor is
  left out; with no sensor at all the row is hidden.
- It updates every 5 s like the temperatures, averaged over those 5 s, so it
  follows load without flicker. Whole watts; one decimal under 10 W.
- Amber/red: none. Power isn't a warning, just information.

### Where the numbers come from
A small root service, `beslintu-power` (in `beslintu-look`, next to the
card), samples every 5 s and writes `/run/beslintu-power/power` (world-readable,
`key=value` lines). The card only reads that file, as it only reads
`/proc` and `/sys` today.

| Part | Source | Notes |
|------|--------|-------|
| CPU | RAPL package energy (`/sys/class/powercap/intel-rapl:0`, Intel and AMD) | root-only since 2020; the service exposes only a 5 s average rounded to 0.1 W |
| CPU (no RAPL) | amdgpu `PPT` of the integrated GPU | AMD APUs: the whole chip |
| GPU, NVIDIA | `nvidia-smi --query-gpu=power.draw` | skipped while the card is runtime-suspended (laptops), so reading never wakes it; 0 W then |
| GPU, AMD discrete | amdgpu `power1_average` / `power1_input` | integrated AMD graphics are inside the CPU figure and never counted twice (integrated: VRAM ≤ 2 GB) |
| GPU, Intel integrated | inside the CPU figure | |
| Whole laptop | battery `power_now` (or `current_now` × `voltage_now`) | only while discharging |

Allowance for the rest (estimate): desktop 25 W, laptop on mains 4 W.
A desktop's CPU and GPU figures are also divided by 0.88 for power supply
loss. These constants live in one place in the card's pure module and are
logged in DECISIONS.md.

### Out of scope
Wall-plug meters, kWh history and per-app power.

## Test seams
- **Card's pure module** (`card.js`, tested by `tests/status-card.js` with
  gjs): parsing the power file, choosing measured vs estimate, the total
  formula, formatting (`≈ 68 W`, `9.8 W`, `CPU 12 W · GPU 24 W · battery`)
  and hiding the row when there is nothing.
- **The service** (shell, root): run against a fake sysfs tree
  (`BESLINTU_POWER_SYS=dir`) with RAPL counters that advance between
  samples (including a counter wrap), a fake amdgpu hwmon (integrated and
  discrete), a fake `nvidia-smi` on PATH and a runtime-suspended NVIDIA
  device; check the written file. In `tests/acceptance.sh`.
- **Live check**: on this ThinkPad (AMD APU) and the desktop PC (Intel CPU +
  RTX 3070) the card shows plausible idle numbers and rises under load; on
  battery the laptop shows the measured total.

## Acceptance criteria
- [x] Power row on the status card with total and measured parts, every 5 s
- [x] `beslintu-power` service writes `/run/beslintu-power/power`; RAPL stays root-only
- [x] Integrated graphics never counted twice; a sleeping NVIDIA GPU is never woken
- [x] On battery: measured total, marked `· battery`
- [x] Row hidden when no sensor exists (e.g. the container, a VM)
- [x] Tests above pass; DESIGN.md and DECISIONS.md updated
- [ ] Released, and the owner sees it on the ThinkPad and the desktop PC

## Comments
- 2026-12-10: Built. Card logic 22 gjs checks, meter 9 fake-sensor checks (4 deliberate bugs all caught), container test ALL PASSED with a throwaway key. Seen drawn in the headless shell on this ThinkPad on battery ("Power 11 W", "CPU 9.8 W · battery"). As a user, without root, the meter read the APU at 3.5 W. Left: release, then the owner looks at the ThinkPad and the desktop PC, idle and under load.
- 2026-12-10: Released as 2026.12.10.5 and promoted to stable. The first try (.4) failed the release test because the upgrade test let the published version install LibreOffice and GSConnect; the test now skips the heavy apps there too. On the dev disk the meter runs and writes cpu_w and battery_w. Left: the owner sees the card (after logging out and in) on the ThinkPad and the desktop PC.
- 2026-12-10 (Claude Code): On the desktop PC (Danish system language) the
  meter wrote `cpu_w=3,3` and its awk dropped nvidia-smi's "23.50", so the
  Power row could not show there. Fixed with LC_ALL=C plus a test under a
  comma-decimal locale. Same change: the meter also writes `gpu_c=` from
  nvidia-smi, and the card shows it as the GPU temperature (RTX 3070 had none).
