#!/bin/bash
# Acceptance test. Runs as root inside a fresh ubuntu:26.04 container. Checks
# only what a machine can observe: installed packages, files, apt behaviour.
#   default:   candidate repo mounted read-only at /repo
#   /prev:     if mounted, the currently published repo: tests upgrading from it
#   LIVE=1:    the published repo on GitHub Pages, bootstrap fetched from there
#   CHANNEL=testing|stable (default testing)
set -uo pipefail
export DEBIAN_FRONTEND=noninteractive
FAIL=0
pass(){ printf '  \e[32mPASS\e[0m %s\n' "$*"; }
fail(){ printf '  \e[31mFAIL\e[0m %s\n' "$*"; FAIL=1; }
check(){ local d=$1; shift; if "$@" >/dev/null 2>&1; then pass "$d"; else fail "$d"; fi; }
section(){ printf '\n== %s\n' "$*"; }

CHANNEL=${CHANNEL:-testing}
LIVE=${LIVE:-}
# Recommends (firmware, drivers) are checked for existence, not downloaded on
# every run: linux-firmware alone is hundreds of MB.
echo 'APT::Install-Recommends "false";' > /etc/apt/apt.conf.d/00test-no-recommends
apt-get update -qq >/dev/null
[ -n "$LIVE" ] && apt-get install -y -qq wget ca-certificates >/dev/null

# Files beslintu-base ships, beyond the apt source and key.
APT_CONF=/etc/apt/apt.conf.d/80beslintu-timeouts
ZRAM_CONF=/usr/lib/systemd/zram-generator.conf.d/50-beslintu.conf
SYSCTL_CONF=/usr/lib/sysctl.d/90-beslintu.conf
JOURNAL_CONF=/usr/lib/systemd/journald.conf.d/50-beslintu.conf

purge_all(){ apt-get purge -y beslintu-base >/dev/null 2>&1; rm -rf /var/lib/apt/lists/*_repo_* /var/lib/apt/lists/*_prev_*; }

if [ -z "$LIVE" ] && [ -f /prev/dists/resolute-$CHANNEL/InRelease ]; then
  section "Upgrade from the published $CHANNEL version"
  if sh /prev/bootstrap.sh --channel "$CHANNEL" --repo file:///prev >/tmp/prev.log 2>&1; then
    OLD=$(dpkg-query -W -f '${Version}' beslintu-base)
    pass "published version $OLD installed"
    sed -i 's#^REPO=.*#REPO=file:///repo#' /etc/beslintu/beslintu.conf
    /usr/lib/beslintu/write-sources
    apt-get update -qq >/dev/null 2>&1
    NEW=$(apt-cache policy beslintu-base | awk '/Candidate:/{print $2}')
    if apt-get install -y beslintu-base </dev/null >/tmp/upgrade.log 2>&1; then pass "upgrade ran non-interactively"
    else fail "upgrade failed"; tail -20 /tmp/upgrade.log; fi
    check "upgraded $OLD -> $NEW" test "$(dpkg-query -W -f '${Version}' beslintu-base)" = "$NEW" -a "$OLD" != "$NEW"
    check "no config file prompts" bash -c '! grep -q "Configuration file" /tmp/upgrade.log'
    check "installed files match the new version" bash -c '[ -z "$(dpkg --verify beslintu-base)" ]'
    check "apt source survived the upgrade" grep -qx 'URIs: file:///repo' /etc/apt/sources.list.d/beslintu.sources
  else
    fail "could not install the published version"; tail -20 /tmp/prev.log
  fi
  purge_all
fi

section "Fresh install via bootstrap ($CHANNEL channel${LIVE:+, live Pages site})"
if [ -n "$LIVE" ]; then
  wget -qO /tmp/bootstrap.sh https://darkbepo.github.io/beslintu/bootstrap.sh
  set -- --channel "$CHANNEL"
else
  cp /repo/bootstrap.sh /tmp/bootstrap.sh
  set -- --channel "$CHANNEL" --repo file:///repo
fi
if sh /tmp/bootstrap.sh "$@" >/tmp/bootstrap.log 2>&1; then
  pass "bootstrap.sh succeeded non-interactively"
else
  fail "bootstrap.sh failed"; tail -20 /tmp/bootstrap.log
fi
check "beslintu-base installed" dpkg -s beslintu-base
check "version file present" test -s /usr/lib/beslintu/version
check "apt source points at $CHANNEL" grep -qx "Suites: resolute-$CHANNEL" /etc/apt/sources.list.d/beslintu.sources
check "apt source uses the shipped keyring" grep -qx 'Signed-By: /usr/share/keyrings/beslintu-archive-keyring.asc' /etc/apt/sources.list.d/beslintu.sources
check "keyring installed" test -s /usr/share/keyrings/beslintu-archive-keyring.asc
check "no bootstrap leftovers" bash -c '! ls /etc/apt/sources.list.d/beslintu-bootstrap.sources /etc/apt/keyrings/beslintu-bootstrap.asc'
OUT=$(apt-get update 2>&1); RC=$?
REPO_MSGS=$(grep -E '^(W|E):' <<<"$OUT" | grep -E 'file:/repo|beslintu|darkbepo' || true)
if [ $RC -eq 0 ] && [ -z "$REPO_MSGS" ] && [ -f /etc/apt/sources.list.d/beslintu.sources ]; then pass "apt update verifies the Beslintu signature"
else fail "apt update had problems with the Beslintu repo"; echo "$REPO_MSGS"; fi

if [ -n "$LIVE" ]; then
  check "default repo is the Pages site" grep -qx 'URIs: https://darkbepo.github.io/beslintu' /etc/apt/sources.list.d/beslintu.sources
fi

# Checks for system settings in this version (only once it ships them; the live
# site may still serve an older version).
if dpkg -L beslintu-base | grep -qx "$ZRAM_CONF"; then
section "System settings"
check "apt timeouts are 15 s, 1 retry" bash -c "apt-config dump | grep -qx 'Acquire::https::Timeout \"15\";' && apt-config dump | grep -qx 'Acquire::Retries \"1\";'"
check "zram: half of RAM up to 8 GB" grep -qx 'zram-size = min(ram / 2, 8192)' $ZRAM_CONF
check "zram: zstd, priority 100" bash -c "grep -qx 'compression-algorithm = zstd' $ZRAM_CONF && grep -qx 'swap-priority = 100' $ZRAM_CONF"
check "zram generator installed" dpkg -s systemd-zram-generator
check "sysctl: swappiness 100" grep -qx 'vm.swappiness = 100' $SYSCTL_CONF
check "sysctl: dirty ratios 5/10, cache pressure 50" bash -c "grep -qx 'vm.dirty_background_ratio = 5' $SYSCTL_CONF && grep -qx 'vm.dirty_ratio = 10' $SYSCTL_CONF && grep -qx 'vm.vfs_cache_pressure = 50' $SYSCTL_CONF"
check "journal capped at 200 MB" grep -qx 'SystemMaxUse=200M' $JOURNAL_CONF
REC=$(dpkg-query -W -f '${Recommends}' beslintu-base | tr -d ' ' | tr ',' ' ')
for p in linux-firmware amd64-microcode intel-microcode mesa-vulkan-drivers mesa-va-drivers \
         intel-media-va-driver-non-free i965-va-driver thermald power-profiles-daemon switcheroo-control; do
  case " $REC " in *" $p "*) ;; *) fail "hardware package $p not recommended"; continue ;; esac
  check "hardware package $p recommended and in the archive" apt-cache show "$p"
done
fi

if [ -z "$LIVE" ]; then
section "Tampered repo is rejected"
rm -rf /tmp/bad && cp -r /repo /tmp/bad
sed -i 's/^Description: .*/Description: tampered/' /tmp/bad/dists/resolute-$CHANNEL/InRelease
sed -i 's#file:///repo#file:///tmp/bad#' /etc/apt/sources.list.d/beslintu.sources
rm -rf /var/lib/apt/lists/*_repo_* /var/lib/apt/lists/*_tmp_bad_*
OUT=$(apt-get update 2>&1)
if grep -qE "^(E|W):.*(tmp/bad|signature|not signed)" <<<"$OUT"; then pass "apt refuses a tampered InRelease"
else fail "apt accepted a tampered InRelease"; echo "$OUT" | tail -5; fi
/usr/lib/beslintu/write-sources; rm -rf /var/lib/apt/lists/*_tmp_bad_*; apt-get update -qq >/dev/null 2>&1
fi

section "Purge"
apt-get purge -y beslintu-base >/dev/null 2>&1
check "beslintu-base gone" bash -c '! dpkg -s beslintu-base 2>/dev/null | grep -q "Status: install ok installed"'
LEFT=$(find /etc -iname '*beslintu*' 2>/dev/null)
if [ -z "$LEFT" ]; then pass "no Beslintu files left in /etc"; else fail "left in /etc: $LEFT"; fi
check "system settings files gone" bash -c "! ls $APT_CONF $ZRAM_CONF $SYSCTL_CONF $JOURNAL_CONF"
check "apt still works after purge" apt-get update -qq

echo; [ $FAIL -eq 0 ] && echo "ALL PASSED" || echo "SOME CHECKS FAILED"
exit $FAIL
