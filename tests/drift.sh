#!/bin/bash
# Tests for scripts/drift on a fake system tree. Usage: tests/drift.sh
HERE=$(cd "$(dirname "$0")" && pwd); D=$HERE/../scripts/drift
R=$(mktemp -d); trap 'rm -rf "$R"' EXIT; FAILED=0
mkdir -p $R/var/lib/dpkg/info $R/var/lib/ucf $R/etc/default $R/etc/modprobe.d $R/usr/local/bin $R/etc/ssl/certs
printf '/etc\n/etc/app.conf\n/etc/owned\n' > $R/var/lib/dpkg/info/app.list
echo shipped > $R/etc/app.conf; echo x > $R/etc/owned
cat > $R/var/lib/dpkg/status <<S
Package: app
Status: install ok installed
Conffiles:
 /etc/app.conf $(echo shipped | md5sum | cut -d' ' -f1)
 /etc/gone.conf 0123456789abcdef0123456789abcdef

S
echo GRUB_TIMEOUT=0 > $R/etc/default/grub
echo "$(echo GRUB_TIMEOUT=5 | md5sum | cut -d' ' -f1)  /etc/default/grub" > $R/var/lib/ucf/hashfile
echo "options nvidia x" > $R/etc/modprobe.d/mine.conf; echo '#!/bin/sh' > $R/usr/local/bin/tool
echo cert > $R/etc/ssl/certs/a.pem; echo old > $R/etc/app.conf.dpkg-old
OUT=$("$D" "$R")
t(){ if eval "$2"; then echo "PASS  $1"; else echo "FAIL  $1"; echo "$OUT"; FAILED=1; fi; }
t "hand-made files in /etc and /usr/local are listed" 'grep -qx "  /etc/modprobe.d/mine.conf" <<<"$OUT" && grep -qx "  /usr/local/bin/tool" <<<"$OUT"'
t "package files and system-made files aren't" '! grep -qE "/etc/owned|/etc/app.conf$|ssl/certs|dpkg-old" <<<"$OUT"'
t "a package config file still as shipped isn't changed" '! sed -n "/^Changed/,\$p" <<<"$OUT" | grep -q app.conf'
t "a ucf config file edited by hand is changed" 'sed -n "/^Changed/,\$p" <<<"$OUT" | grep -qx "  /etc/default/grub"'
echo edited > $R/etc/app.conf; OUT=$("$D" "$R")
t "an edited package config file is changed" 'sed -n "/^Changed/,\$p" <<<"$OUT" | grep -qx "  /etc/app.conf"'
OUT=$("$D" --all "$R")
t "--all shows the system-made files too" 'grep -q ssl/certs/a.pem <<<"$OUT"'
exit $FAILED
