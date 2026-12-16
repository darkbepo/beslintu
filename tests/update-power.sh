#!/bin/bash
# tests/update-power.sh [SCRIPT]: update-power against made-up power supplies.
P=${1:-$(dirname "$0")/../packages/base/usr/lib/beslintu/update-power}
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; bad=0
supply(){ mkdir -p "$T/s/$1"; local d=$T/s/$1; shift; for kv; do echo "${kv#*=}" > "$d/${kv%%=*}"; done; }
want(){ BESLINTU_POWER_SUPPLY=$T/s "$P" >/dev/null 2>"$T/err"; local rc=$?
  if [ $rc = "$1" ] && [ ! -s "$T/err" ]; then echo "ok: $2"; else echo "FAIL: $2 (exit $rc, wanted $1) $(cat "$T/err")"; bad=1; fi
  rm -rf "$T/s"; mkdir "$T/s"; }
mkdir "$T/s"
want 0 "desktop with nothing in power_supply"
supply AC type=Mains online=1; supply BAT0 type=Battery capacity=5
want 0 "plugged in, battery nearly empty"
supply AC type=Mains online=0; supply BAT0 type=Battery capacity=50
want 0 "on battery, 50 %"
supply AC type=Mains online=0; supply BAT0 type=Battery capacity=49
want 1 "on battery, 49 %"
supply usb type=USB online=1 scope=System; supply BAT0 type=Battery capacity=10
want 0 "charging over USB-C only"
supply AC type=Mains online=0; supply BAT0 type=Battery capacity=90; supply BAT1 type=Battery capacity=20
want 0 "two batteries, 55 % together"
supply AC type=Mains online=0; supply BAT0 type=Battery capacity=20; supply mouse type=Battery capacity=100 scope=Device
want 1 "a full mouse doesn't count"
supply mouse type=Battery capacity=10 scope=Device
want 0 "desktop with a wireless mouse"
supply AC type=Mains online=0; supply BAT0 type=Battery
want 1 "battery level unreadable"
exit $bad
