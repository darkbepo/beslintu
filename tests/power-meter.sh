#!/bin/bash
# Tests for the power meter (spec 012) against fake /sys trees.
#   tests/power-meter.sh [METER]   METER: the script; default: the source tree
# Prints PASS/FAIL lines and exits 1 on any failure.
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
METER=${1:-$HERE/../packages/look/usr/lib/beslintu/power}
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
failed=0

# put FILE VALUE: write a fake sysfs value.
put(){ mkdir -p "$(dirname "$1")"; printf '%s\n' "$2" > "$1"; }

# run NAME [E1]: one 1 s sample of $T/<NAME>; E1 is the RAPL counter after it.
run(){
  local root=$T/$1 rapl=$T/$1/sys/class/powercap/intel-rapl:0
  mkdir -p "$root/sys"
  PATH="$T/$1/bin:/usr/bin:/bin" BESLINTU_POWER_SYS=$root BESLINTU_POWER_OUT=$root/out \
    BESLINTU_POWER_INTERVAL=1 "$METER" --once &
  local pid=$!
  if [ -n "${2:-}" ]; then sleep 0.4; put "$rapl/energy_uj" "$2"; fi
  wait $pid
  grep -v '^time=' "$root/out" | tr '\n' ' ' | sed 's/ $//'
}

check(){
  if [ "$2" = "$3" ]; then echo "PASS  $1"
  else echo "FAIL  $1"; echo "      got  $2"; echo "      want $3"; failed=$((failed + 1)); fi
}

nvsmi(){ # nvsmi CASE OUTPUT: a fake nvidia-smi that logs its calls
  mkdir -p "$T/$1/bin"
  printf '#!/bin/sh\necho called >> "%s/nvsmi.log"\necho "%s"\n' "$T/$1" "$2" > "$T/$1/bin/nvidia-smi"
  chmod +x "$T/$1/bin/nvidia-smi"
}
nvgpu(){ # nvgpu CASE STATUS: an NVIDIA display device with runtime status
  local d=$T/$1/sys/bus/pci/devices/0000:01:00.0
  put "$d/vendor" 0x10de; put "$d/class" 0x030000; put "$d/power/runtime_status" "$2"
}
amd(){ # amd CASE hwmonN VRAM_BYTES FILE MICROWATTS
  local h=$T/$1/sys/class/hwmon/$2
  put "$h/name" amdgpu; put "$h/device/mem_info_vram_total" "$3"; put "$h/$4" "$5"
}
bat(){ # bat CASE NAME STATUS SCOPE [power_now | current voltage]
  local b=$T/$1/sys/class/power_supply/$2
  put "$b/type" Battery; put "$b/status" "$3"; [ -n "$4" ] && put "$b/scope" "$4"
  if [ $# -eq 5 ]; then put "$b/power_now" "$5"; fi
  if [ $# -eq 6 ]; then put "$b/current_now" "$5"; put "$b/voltage_now" "$6"; fi
}

# Intel desktop with an awake RTX card: RAPL over 1 s, nvidia-smi summed.
R=$T/intel/sys/class/powercap/intel-rapl:0
put "$R/energy_uj" 1000000; put "$R/max_energy_range_uj" 262143328850
nvgpu intel active; nvsmi intel "23.50, 41"
bat intel hidpp_battery_0 Discharging Device 5000000
check "Intel desktop: RAPL watts, NVIDIA watts, a mouse battery is no laptop" \
  "$(run intel 11000000)" "kind=desktop cpu_w=10.0 gpu_w=23.5 gpu_c=41"

# A comma-decimal locale (the desktop PC is Danish): still "10.0", read right.
L=$(locale -a 2>/dev/null | grep -iE '^(da_DK|de_DE)\.utf-?8$' | head -1)
if [ -n "$L" ]; then
  R=$T/danish/sys/class/powercap/intel-rapl:0
  put "$R/energy_uj" 1000000; put "$R/max_energy_range_uj" 262143328850
  nvgpu danish active; nvsmi danish "23.50, 41"
  check "comma-decimal locale ($L): dots, NVIDIA figures kept" \
    "$(LC_ALL=$L run danish 11000000)" "kind=desktop cpu_w=10.0 gpu_w=23.5 gpu_c=41"
else
  echo "SKIP  comma-decimal locale (none installed)"
fi

# RAPL counter wraps during the sample.
R=$T/wrap/sys/class/powercap/intel-rapl:0
put "$R/energy_uj" 262142328850; put "$R/max_energy_range_uj" 262143328850
check "RAPL counter wrap" "$(run wrap 4000000)" "kind=desktop cpu_w=5.0"

# AMD laptop APU, RAPL unreadable/absent: the integrated GPU's PPT is the CPU;
# on battery the battery's own figure.
amd apu hwmon3 1073741824 power1_input 7541000
bat apu BAT0 Discharging "" 11400000
check "AMD APU laptop on battery: PPT as CPU, no GPU, battery watts" \
  "$(run apu)" "kind=laptop cpu_w=7.5 battery_w=11.4"

# Laptop with a sleeping NVIDIA GPU, charging, battery reports current/voltage.
nvgpu sleep suspended; nvsmi sleep "40.00"
bat sleep BAT0 Charging "" 1000000 12000000
check "sleeping NVIDIA: 0 W, charging: no battery figure" "$(run sleep)" "kind=laptop gpu_w=0"
check "sleeping NVIDIA is never asked (that would wake it)" "$(test -e $T/sleep/nvsmi.log && echo asked || echo not)" "not"

# Discharging with current and voltage only.
bat cv BAT1 Discharging "" 1000000 12000000
check "battery watts from current x voltage" "$(run cv)" "kind=laptop battery_w=12.0"

# Discrete AMD card next to an AMD APU: only the discrete one is a GPU.
amd dgpu hwmon2 8589934592 power1_average 45000000
amd dgpu hwmon4 536870912 power1_input 9000000
check "discrete AMD card counted, the APU's graphics not twice" "$(run dgpu)" "kind=desktop cpu_w=9.0 gpu_w=45.0"

# A VM: nothing.
check "no sensors: only the kind" "$(run vm)" "kind=desktop"
check "file is world-readable" "$(stat -c %a $T/vm/out)" "644"

if [ $failed -gt 0 ]; then echo "$failed failed"; exit 1; fi
