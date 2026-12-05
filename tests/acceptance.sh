#!/bin/bash
# Acceptance test. Runs as root inside a fresh ubuntu:26.04 container with the
# candidate Beslintu repo mounted read-only at /repo. Checks only what a
# machine can observe: installed packages, files, apt behaviour.
set -uo pipefail
export DEBIAN_FRONTEND=noninteractive
FAIL=0
pass(){ printf '  \e[32mPASS\e[0m %s\n' "$*"; }
fail(){ printf '  \e[31mFAIL\e[0m %s\n' "$*"; FAIL=1; }
check(){ local d=$1; shift; if "$@" >/dev/null 2>&1; then pass "$d"; else fail "$d"; fi; }
section(){ printf '\n== %s\n' "$*"; }

section "Fresh install via bootstrap (testing channel)"
apt-get update -qq >/dev/null
if sh /repo/bootstrap.sh --channel testing --repo file:///repo >/tmp/bootstrap.log 2>&1; then
  pass "bootstrap.sh succeeded non-interactively"
else
  fail "bootstrap.sh failed"; tail -20 /tmp/bootstrap.log
fi
check "beslintu-base installed" dpkg -s beslintu-base
check "version file present" test -s /usr/lib/beslintu/version
check "apt source points at testing" grep -qx 'Suites: resolute-testing' /etc/apt/sources.list.d/beslintu.sources
check "apt source uses the shipped keyring" grep -qx 'Signed-By: /usr/share/keyrings/beslintu-archive-keyring.asc' /etc/apt/sources.list.d/beslintu.sources
check "keyring installed" test -s /usr/share/keyrings/beslintu-archive-keyring.asc
check "no bootstrap leftovers" bash -c '! ls /etc/apt/sources.list.d/beslintu-bootstrap.sources /etc/apt/keyrings/beslintu-bootstrap.asc'
OUT=$(apt-get update 2>&1); RC=$?
REPO_MSGS=$(grep -E '^(W|E):' <<<"$OUT" | grep -E 'file:/repo|beslintu' || true)
if [ $RC -eq 0 ] && [ -z "$REPO_MSGS" ] && [ -f /etc/apt/sources.list.d/beslintu.sources ]; then pass "apt update verifies the Beslintu signature"
else fail "apt update had problems with the Beslintu repo"; echo "$REPO_MSGS"; fi

section "Tampered repo is rejected"
rm -rf /tmp/bad && cp -r /repo /tmp/bad
sed -i 's/^Description: .*/Description: tampered/' /tmp/bad/dists/resolute-testing/InRelease
sed -i 's#file:///repo#file:///tmp/bad#' /etc/apt/sources.list.d/beslintu.sources
rm -rf /var/lib/apt/lists/*_repo_* /var/lib/apt/lists/*_tmp_bad_*
OUT=$(apt-get update 2>&1)
if grep -qE "^(E|W):.*(tmp/bad|signature|not signed)" <<<"$OUT"; then pass "apt refuses a tampered InRelease"
else fail "apt accepted a tampered InRelease"; echo "$OUT" | tail -5; fi
/usr/lib/beslintu/write-sources; rm -rf /var/lib/apt/lists/*_tmp_bad_*; apt-get update -qq >/dev/null 2>&1

section "Purge"
apt-get purge -y beslintu-base >/dev/null 2>&1
check "beslintu-base gone" bash -c '! dpkg -s beslintu-base 2>/dev/null | grep -q "Status: install ok installed"'
LEFT=$(find /etc -iname '*beslintu*' 2>/dev/null)
if [ -z "$LEFT" ]; then pass "no Beslintu files left in /etc"; else fail "left in /etc: $LEFT"; fi
check "apt still works after purge" apt-get update -qq

echo; [ $FAIL -eq 0 ] && echo "ALL PASSED" || echo "SOME CHECKS FAILED"
exit $FAIL
