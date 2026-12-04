#!/usr/bin/env bash
# install-apps.sh — replace Firefox with Brave, add Discord, Parsec, AnyDesk.
# Everything comes from each vendor's own apt repo or download URL.
#
# Usage:  sudo ./install-apps.sh
set -euo pipefail

[[ $EUID -eq 0 ]] || { echo "Run with sudo."; exit 1; }
USER_NAME=${SUDO_USER:-}
export DEBIAN_FRONTEND=noninteractive
say(){ printf '\n\e[1;36m==> %s\e[0m\n' "$*"; }

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
apt-get install -y curl ca-certificates gpg
install -d -m 0755 /etc/apt/keyrings

# ---------------------------------------------------------------------------
say "1/5 Brave (official apt repo, updates with the system)"
curl -fsSLo /usr/share/keyrings/brave-browser-archive-keyring.gpg \
  https://brave-browser-apt-release.s3.brave.com/brave-browser-archive-keyring.gpg
echo "deb [arch=amd64 signed-by=/usr/share/keyrings/brave-browser-archive-keyring.gpg] https://brave-browser-apt-release.s3.brave.com/ stable main" \
  > /etc/apt/sources.list.d/brave-browser-release.list

# ---------------------------------------------------------------------------
say "2/5 AnyDesk repo (official apt repo)"
curl -fsSL https://keys.anydesk.com/repos/DEB-GPG-KEY -o /etc/apt/keyrings/keys.anydesk.com.asc
echo "deb [signed-by=/etc/apt/keyrings/keys.anydesk.com.asc] https://deb.anydesk.com all main" \
  > /etc/apt/sources.list.d/anydesk-stable.list

# Refresh only the two new sources, so an unrelated slow repo can't stall us
for src in brave-browser-release anydesk-stable; do
  apt-get update -o Acquire::https::Timeout=30 \
    -o Dir::Etc::sourcelist="sources.list.d/$src.list" \
    -o Dir::Etc::sourceparts="-" -o APT::Get::List-Cleanup="0"
done
apt-get install -y brave-browser anydesk

# ---------------------------------------------------------------------------
say "3/5 Discord (official .deb)"
curl -fL -o "$TMP/discord.deb" "https://discord.com/api/download?platform=linux&format=deb"
apt-get install -y "$TMP/discord.deb"

# ---------------------------------------------------------------------------
say "4/5 Parsec (official .deb)"
curl -fL -o "$TMP/parsec.deb" https://builds.parsec.app/package/parsec-linux.deb
apt-get install -y "$TMP/parsec.deb"

# ---------------------------------------------------------------------------
say "5/5 Remove Firefox, make Brave the default browser"
snap remove --purge firefox 2>/dev/null || true
# Ubuntu's 'firefox' deb is only a transitional package that reinstalls the snap
apt-get purge -y firefox 2>/dev/null || true
# Stop apt from pulling the Firefox snap back in later
cat > /etc/apt/preferences.d/no-firefox <<'EOF'
Package: firefox*
Pin: release o=Ubuntu
Pin-Priority: -1
EOF
update-alternatives --set x-www-browser /usr/bin/brave-browser-stable 2>/dev/null || true
if [[ -n $USER_NAME ]]; then
  sudo -u "$USER_NAME" xdg-settings set default-web-browser brave-browser.desktop || true
  # Swap Firefox for Brave in the GNOME dock favourites
  sudo -u "$USER_NAME" DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$(id -u "$USER_NAME")/bus" \
    bash -c 'f=$(gsettings get org.gnome.shell favorite-apps); \
      gsettings set org.gnome.shell favorite-apps "${f//firefox_firefox.desktop/brave-browser.desktop}"' || true
fi

cat <<'EOF'

Done.
 - Brave and AnyDesk update with normal system updates.
 - Discord and Parsec came as .deb files: Discord will ask you to download a new
   .deb when it updates (re-run this script, or: sudo apt install ./discord-*.deb).
 - Parsec on Linux can only CONNECT to other machines, not host.
 - AnyDesk: connecting OUT works normally. Being controlled on Wayland asks
   you to approve a screen-share prompt each session, and may be limited.
EOF
