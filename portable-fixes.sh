#!/usr/bin/env bash
# portable-fixes.sh — follow-up fixes for the portable NVMe install.
#   1. apt gives up fast on blocked repos (e.g. Tailscale on firewalled networks)
#   4. SSD health (SMART through the JMicron bridge) + firmware update check
#   5. Pin a generic (not host-only) dracut initramfs and verify its drivers
#   8. Hibernation off on every machine (resuming on a different host corrupts data)
#   6. Then runs install-apps.sh (Brave, Discord, Parsec, AnyDesk; Firefox out)
# NVIDIA (7) was already done by portable-optimize.sh --nvidia; this only verifies it.
#
# Usage:  sudo ./portable-fixes.sh            (log: ./portable-fixes.log)
set -uo pipefail
[[ $EUID -eq 0 ]] || { echo "Run with sudo."; exit 1; }
HERE=$(cd "$(dirname "$0")" && pwd)
LOG=$HERE/portable-fixes.log
exec > >(tee "$LOG") 2>&1
export DEBIAN_FRONTEND=noninteractive
say(){ printf '\n\e[1;36m==> %s\e[0m\n' "$*"; }
ok(){ printf '   \e[32mOK\e[0m  %s\n' "$*"; }
bad(){ printf '   \e[31m!!\e[0m  %s\n' "$*"; }
DISK=/dev/$(lsblk -no PKNAME "$(findmnt -no SOURCE /)")

# ---------------------------------------------------------------------------
say "1. apt: fail fast on unreachable/blocked repos"
cat > /etc/apt/apt.conf.d/99-portable-timeouts <<'EOF'
// Firewalled networks (school/work/hotel) often accept the TCP connection and
// then silently drop TLS for blocked sites, which makes apt hang for minutes.
Acquire::http::Timeout "15";
Acquire::https::Timeout "15";
Acquire::Retries "1";
EOF
ok "wrote /etc/apt/apt.conf.d/99-portable-timeouts"
T0=$(date +%s); apt-get update -q >/dev/null 2>&1; T1=$(date +%s)
ok "full 'apt-get update' now takes $((T1-T0))s (blocked repos are skipped with a warning)"
if ! timeout 10 curl -4 -sSo /dev/null https://controlplane.tailscale.com/ 2>/dev/null; then
  bad "Tailscale is blocked by THIS network's firewall (it serves an 'Access Denied' page)."
  bad "It will work again on networks that allow it; nothing to fix on this machine."
fi

# ---------------------------------------------------------------------------
say "4. SSD health + firmware"
apt-get install -y -q smartmontools nvme-cli >/dev/null && ok "smartmontools, nvme-cli installed"
SMART=$HERE/ssd-health.txt
if smartctl -d sntjmicron -a "$DISK" > "$SMART" 2>&1; then :; fi
grep -E 'Model Number|Firmware Version|SMART overall|Critical Warning|Temperature:|Available Spare:|Percentage Used|Data Units Written|Power On Hours|Unsafe Shutdowns|Media and Data Integrity Errors|Error Information Log Entries' "$SMART" | sed 's/^/   /'
FW=$(awk -F: '/Firmware Version/{gsub(/ /,"",$2); print $2}' "$SMART")
USED=$(awk -F: '/Percentage Used/{gsub(/[ %]/,"",$2); print $2}' "$SMART")
case "$FW" in
  3B7QCXE7) ok "SSD firmware $FW is the latest Samsung released for the 960 EVO" ;;
  "")       bad "could not read SSD firmware through the USB bridge (see $SMART)" ;;
  *)        bad "SSD firmware $FW is OLDER than Samsung's final 960 EVO firmware 3B7QCXE7."
            bad "Updating needs the SSD in a real M.2 slot (not over USB): Samsung's NVMe firmware ISO or Magician." ;;
esac
[[ -n $USED ]] && { (( USED < 50 )) && ok "wear: ${USED}% of rated endurance used" || bad "wear: ${USED}% of rated endurance used — plan a replacement"; }
ok "USB bridge: JMicron JMS583, firmware $(cat /sys/block/${DISK#/dev/}/device/rev 2>/dev/null) (no vendor updates published for Linux)"
say "   fwupd / LVFS firmware updates for everything on this machine"
fwupdmgr refresh --force -y >/dev/null 2>&1 || true
fwupdmgr get-updates -y --no-unreported-check 2>&1 | sed 's/^/   /' | head -40
echo "   (Nothing is flashed. Host-laptop BIOS updates are listed only for the machine you're on.)"
# I/O scheduler: 'none' is lowest latency for an SSD behind a fast UAS bridge
cat > /etc/udev/rules.d/60-usb-ssd-scheduler.rules <<'EOF'
ACTION=="add|change", SUBSYSTEM=="block", KERNEL=="sd[a-z]", ATTR{queue/rotational}=="0", ATTRS{idVendor}=="152d", ATTRS{idProduct}=="0583", ATTR{queue/scheduler}="none"
EOF
udevadm control --reload; udevadm trigger -s block -c change
ok "I/O scheduler for the SSD: $(cat /sys/block/${DISK#/dev/}/queue/scheduler)"

# ---------------------------------------------------------------------------
say "8. Hibernation off (never resume a portable disk on another machine)"
mkdir -p /etc/systemd/sleep.conf.d
cat > /etc/systemd/sleep.conf.d/90-portable.conf <<'EOF'
[Sleep]
AllowHibernation=no
AllowSuspendThenHibernate=no
AllowHybridSleep=no
EOF
ok "CanHibernate=$(busctl call org.freedesktop.login1 /org/freedesktop/login1 org.freedesktop.login1.Manager CanHibernate | awk '{print $2}')  (na = disabled). Normal suspend still works."

# ---------------------------------------------------------------------------
say "6. Apps: Brave, Discord, Parsec, AnyDesk; remove Firefox"
bash "$HERE/install-apps.sh" || bad "install-apps.sh failed — see above"

# ---------------------------------------------------------------------------
say "5. Generic initramfs (dracut) — boots on any laptop, not just this one"
# Ubuntu 26.04 builds the initramfs with dracut; /etc/initramfs-tools/* is ignored.
cat > /etc/dracut.conf.d/90-portable.conf <<'EOF'
# Portable disk: never build a host-only initramfs.
hostonly="no"
# Make sure the root disk is reachable on any USB/NVMe/Thunderbolt controller.
add_drivers+=" xhci_pci xhci_hcd uas usb_storage nvme vmd ahci thunderbolt typec_ucsi ucsi_acpi "
EOF
ok "wrote /etc/dracut.conf.d/90-portable.conf"
update-initramfs -u -k all
for k in /boot/initrd.img-*; do
  ver=${k#/boot/initrd.img-}
  mods=$(lsinitrd "$k" 2>/dev/null)
  miss=""
  for m in xhci-pci uas usb-storage nvme thunderbolt; do
    grep -qE "/${m//-/[-_]}\.ko" <<<"$mods" || miss+=" $m"
  done
  [[ -z $miss ]] && ok "$ver: all boot drivers present ($(du -h "$k" | cut -f1))" || bad "$ver: MISSING:$miss"
done

# ---------------------------------------------------------------------------
say "7. NVIDIA check (installed earlier)"
modinfo -F signer nvidia 2>/dev/null | grep -q Canonical && ok "nvidia module signed by Canonical (Secure Boot OK on every machine)" || bad "nvidia module not Canonical-signed"
dpkg -l 'nvidia-dkms*' 'dkms' 2>/dev/null | grep -q '^ii' && bad "DKMS is installed — its modules won't load on other Secure Boot machines" || ok "no DKMS"
ok "PRIME mode: $(prime-select query 2>/dev/null)"

chown "${SUDO_USER:-root}:" "$LOG" "$SMART" 2>/dev/null
say "Done. Full log: $LOG   SSD report: $SMART"
