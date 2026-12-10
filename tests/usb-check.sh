#!/bin/bash
# Tests for usb-check (backlog: USB disk without beslintu-portable) with fake
# findmnt, lsblk, dpkg-query and notify-send. Usage: tests/usb-check.sh [SCRIPT]
HERE=$(cd "$(dirname "$0")" && pwd)
S=${1:-$HERE/../packages/base/usr/lib/beslintu/usb-check}
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; mkdir -p "$T/bin"; FAILED=0
fake(){ printf '#!/bin/sh\n%s\n' "$2" > "$T/bin/$1"; chmod 755 "$T/bin/$1"; }
fake findmnt 'echo /dev/mapper/root'
fake lsblk 'cat "'"$T"'/tran"'
fake dpkg-query 'cat "'"$T"'/portable"'
fake notify-send 'echo "$@" >> "'"$T"'/notes"'
run(){  # desc lsblk-transports portable-status want(notified|quiet)
  printf '%b' "$2" > "$T/tran"; printf '%s' "$3" > "$T/portable"; rm -f "$T/notes"
  PATH="$T/bin:$PATH" sh "$S"
  got=quiet; [ -s "$T/notes" ] && got=notified
  if [ "$got" = "$4" ]; then echo "PASS  $1"; else echo "FAIL  $1: got $got, want $4"; FAILED=1; fi
}
run "USB disk, no portable package: told once, with the command" '\n\nusb\n' not-installed notified
grep -q "sudo apt install beslintu-portable" "$T/notes" && echo "PASS  ...the notification has the command" || { echo "FAIL  command missing"; FAILED=1; }
run "USB disk, portable installed: quiet" '\n\nusb\n' installed quiet
run "internal NVMe (encrypted): quiet" '\n\nnvme\n' not-installed quiet
run "internal SATA: quiet" '\nsata\n' not-installed quiet
exit $FAILED
