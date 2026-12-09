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
-----BEGIN PGP PUBLIC KEY BLOCK-----

mQINBGsT2/gBEACkcCm9hIhTfs3evXwVN+v/3l9LdGr84YnsVNSKkWgwTp4gQgny
XMQ05rJhi6LRuyxPKYRq9xFYdehWj/WJnyPS7ugQ2SEIv9Lh4n+mHO4AXrmUOHRr
H8YtHlVdnahzYPPki+hOmauEDoBF1ht4BkWvHnFYMapiBxHGS6jrnq1zd8wmsFGh
2dFF4REM+xcd/BZE/GVxuaYGstYqAF5pImhy+O2zWspIzTA7AI06Ai1E+7l+oBH/
xX/X62YdwqermX8G9z5A6D4FKPs1efb+S7B8MzFDL7qekKPE4sI56pRGdaosRYyY
0Sh0VZ7lmoRlfj+YgsCw0wFDgOQGnlpapbXTDXcWW7a8/YP6LEVZoTWzeEevvgSy
xV5GjvPHWEP9ALfzxk4BGBdZdXffO/6v0iWd7OGFDjexy8zs2s7vHPHYdoEvkzX+
KV/OsXO9D3sAoFNgrgeKqljlBVrc7ap/bNPN1FBlny1b9nG6e7Wrk4ENmenltrV+
wy6vD+tcAvqKo2VGBpbopavSKHAXLfzrbHjWvywkyp6mF2V1OGQlEm0KRcXH9fs7
aeEfUQM/0tMXSqjTOZMrQfGNnn+kl1NH9Oe2WT9U4ej8rrTOmLe6j5OFrByXd/L0
yS4bVslXXs7BGBZfxs50f8TFT++hfPrjz4GGMklM73yffrLsbXjfvflEowARAQAB
tBxCZXNsaW50dSBBcmNoaXZlIFNpZ25pbmcgS2V5iQJOBBMBCgA4FiEEUa/ftQyO
HN8MWo/Ey2iSGgWeACwFAmsT2/gCGwMFCwkIBwIGFQoJCAsCBBYCAwECHgECF4AA
CgkQy2iSGgWeACynyg//Td+VBE8idVtB4pkaN5Iyav2TGliRk6nzwbR+zzZK69N0
ZLj9pDsgeYYmNAQ3iGhFuto7QjOiBDK71PymVjch5WYmNbvZDZt1Ev1EDUECR6nF
0a/34q6jhchji3IEReTK1+G4mnYMCl+stvC0MpiT2gAkHjl+0De3EVOZ5fPCkV8A
5K5vaXcoUx/ikyQ78IsgOAIhbtmqU6sEUjwH3FN+X7NnjC1I6qPl9CH4XOtE+Zat
YGVX9659tZJm/oqCak6xxrUm++jDmkp8RByfnsLESngWWGWXX2MCPxvi95XP9UW0
Grpayw5Cz3SSt2BuawG2j/c6q01mqoYLYStUel/rFEdSVqZHryaSmqAZFbyYpPHl
PkJuQ9bgm0OwWf31EcUQ4LWd0Gyt3wUvK1ZNxOd+qMy3digPS0fxNZKKnG4r/6Zn
iXZPBbe41tZwS3SyRGkWPr6Bib6ajTjqhcnIBQsSn/bXHMVG5zu8OtkJvFi0cFZi
4CzUSywzy0smTU+yAEN1BiptL83+X1w+zUmV8SexqVoyD0L0YwBEmjz1cOotbOnA
gNTmIh8xWVVl+Ud7PtcavZwpz5uJIPjoIo+H0Wp6r9vmESZ9YBRIA3+hY7Nf94eA
HpBAgTLFRubBuIgHks9DZEur72m8G5Kw8UGq8ZRu49UQioFVJaMyS+GGyXnpQN0=
=ynUa
-----END PGP PUBLIC KEY BLOCK-----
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
