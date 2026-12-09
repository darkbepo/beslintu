#!/bin/sh
# Beslintu bootstrap: turn a plain Ubuntu 26.04 into Beslintu.
#   wget -qO- https://darkbepo.github.io/beslintu/bootstrap.sh | sudo sh
#   ... | sudo sh -s -- --channel testing
# Options: --channel stable|testing (default stable), --repo URL (testing only).
set -eu
CHANNEL=stable
REPO=https://darkbepo.github.io/beslintu
while [ $# -gt 0 ]; do
  case "$1" in
    --channel) CHANNEL=$2; shift 2 ;;
    --repo)    REPO=$2; shift 2 ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done
case "$CHANNEL" in stable|testing) ;; *) echo "--channel must be stable or testing" >&2; exit 1 ;; esac
[ "$(id -u)" -eq 0 ] || { echo "Run as root (sudo)." >&2; exit 1; }
. /etc/os-release
[ "${VERSION_CODENAME:-}" = resolute ] || { echo "Beslintu needs Ubuntu 26.04 (resolute); this is ${PRETTY_NAME:-unknown}." >&2; exit 1; }
export DEBIAN_FRONTEND=noninteractive

# The public key is built into this script when it is published.
KEY=/etc/apt/keyrings/beslintu-bootstrap.asc
SRC=/etc/apt/sources.list.d/beslintu-bootstrap.sources
mkdir -p /etc/apt/keyrings /etc/beslintu
cat > "$KEY" <<'KEYEOF'
__BESLINTU_KEY__
KEYEOF
cleanup(){ rm -f "$KEY" "$SRC"; }
trap cleanup EXIT

{ echo "# Beslintu machine settings"
  echo "CHANNEL=$CHANNEL"
  [ "$REPO" = https://darkbepo.github.io/beslintu ] || echo "REPO=$REPO"
} > /etc/beslintu/beslintu.conf

if dpkg -s beslintu-base 2>/dev/null | grep -q '^Status: install ok installed' \
   && [ -x /usr/lib/beslintu/write-sources ]; then
  # Already Beslintu: a second, temporary source for the same repo would clash
  # with the installed one, so just apply the (possibly new) settings.
  echo "==> Beslintu repository already set up; switching to $CHANNEL"
  /usr/lib/beslintu/write-sources
else
  # Fresh Ubuntu lists first: beslintu-base needs universe and multiverse, which
  # a machine installed without internet doesn't have lists for yet.
  echo "==> Refreshing Ubuntu's package lists"
  apt-get update
  printf 'Types: deb\nURIs: %s\nSuites: resolute-%s\nComponents: main\nSigned-By: %s\n' \
    "$REPO" "$CHANNEL" "$KEY" > "$SRC"
  echo "==> Adding the Beslintu repository ($CHANNEL)"
  apt-get update -o Dir::Etc::sourcelist=- -o Dir::Etc::sourceparts=- \
    -o "Dir::Etc::sourcelist=$SRC" -o APT::Get::List-Cleanup=0
  apt-get install -y beslintu-base
fi
cleanup

echo "==> Installing Beslintu"
apt-get update
if apt-cache show beslintu-desktop >/dev/null 2>&1; then apt-get install -y beslintu-desktop; fi
# Brave and AnyDesk need the repos beslintu-apps just added; the helper
# installs them and Discord and Parsec (later runs come from its timer).
if [ -x /usr/lib/beslintu/vendor-apps ]; then
  echo "==> Installing apps (Brave, AnyDesk, Discord, Parsec, and the games: Steam, Heroic, Proton)"
  /usr/lib/beslintu/vendor-apps
fi
echo "Beslintu $(cat /usr/lib/beslintu/version) installed ($CHANNEL channel)."
