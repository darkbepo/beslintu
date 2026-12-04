#!/usr/bin/env bash
# portable-optimize.sh — make an external-NVMe Ubuntu 26.04 install boot and run
# well on any Intel / AMD / NVIDIA machine (Lenovo, HP laptops, desktop PC).
#
# Usage:
#   sudo ./portable-optimize.sh                 # base tweaks only (safe on every machine)
#   sudo ./portable-optimize.sh --nvidia        # + NVIDIA driver, open modules (GTX 16xx / RTX 20xx and newer)
#   sudo ./portable-optimize.sh --nvidia=legacy # + NVIDIA driver 580 closed modules (GTX 9xx / 10xx)
#   sudo ./portable-optimize.sh --local-rtc     # + keep hardware clock in local time (stops Windows hosts' clocks drifting)
#   sudo ./portable-optimize.sh --keep-kdump    # don't remove kdump (it reserves ~512 MB RAM)
#
# Every file it changes is backed up to /root/portable-backup-<date>/.
set -euo pipefail

[[ $EUID -eq 0 ]] || { echo "Run with sudo."; exit 1; }

NVIDIA=""; LOCAL_RTC=0; KEEP_KDUMP=0
for a in "$@"; do
  case "$a" in
    --nvidia|--nvidia=open) NVIDIA=open ;;
    --nvidia=legacy)        NVIDIA=legacy ;;
    --local-rtc)            LOCAL_RTC=1 ;;
    --keep-kdump)           KEEP_KDUMP=1 ;;
    *) echo "Unknown option: $a"; exit 1 ;;
  esac
done

# Never let apt/dpkg wait on (or get paused by) the terminal
export DEBIAN_FRONTEND=noninteractive
apt-get(){ command apt-get -o Dpkg::Progress-Fancy=0 -o Dpkg::Use-Pty=0 "$@" </dev/null; }

BK=/root/portable-backup-$(date +%Y%m%d-%H%M%S); mkdir -p "$BK"
backup(){ [[ -e $1 ]] && cp -a --parents "$1" "$BK"/ || true; }
say(){ printf '\n\e[1;36m==> %s\e[0m\n' "$*"; }

ROOT_DEV=$(findmnt -no SOURCE /)
DISK=/dev/$(lsblk -no PKNAME "$ROOT_DEV")
echo "Root: $ROOT_DEV on $DISK   Backups: $BK"

# ---------------------------------------------------------------------------
say "1/9 Packages: drivers, firmware, video acceleration for every GPU vendor"
apt-get update
avail(){ for p in "$@"; do apt-cache show "$p" &>/dev/null && echo "$p" || echo "   (skipping unavailable: $p)" >&2; done; }
apt-get install -y $(avail \
  linux-firmware amd64-microcode intel-microcode \
  mesa-vulkan-drivers mesa-va-drivers mesa-vdpau-drivers \
  intel-media-va-driver-non-free i965-va-driver \
  vainfo vulkan-tools mesa-utils \
  systemd-zram-generator thermald power-profiles-daemon switcheroo-control)

# ---------------------------------------------------------------------------
say "2/9 initramfs: include all storage/USB drivers (not just this laptop's)"
# Ubuntu 26.04 builds the initramfs with dracut; /etc/initramfs-tools/* is ignored.
mkdir -p /etc/dracut.conf.d
backup /etc/dracut.conf.d/90-portable.conf
cat > /etc/dracut.conf.d/90-portable.conf <<'EOF'
# Portable disk: never build a host-only initramfs.
hostonly="no"
# Make sure the root disk is reachable on any USB/NVMe/Thunderbolt controller.
add_drivers+=" xhci_pci xhci_hcd uas usb_storage nvme vmd ahci thunderbolt typec_ucsi ucsi_acpi "
EOF

# ---------------------------------------------------------------------------
say "3/9 Kernel cmdline + GRUB menu (visible menu, safe-graphics & Ventoy entries)"
mkdir -p /etc/default/grub.d
cat > /etc/default/grub.d/99-portable.cfg <<'EOF'
# Show the menu so you can pick "safe graphics" on a weird machine
GRUB_TIMEOUT_STYLE=menu
GRUB_TIMEOUT=3
GRUB_RECORDFAIL_TIMEOUT=5
# usbcore.autosuspend=-1 : never let USB power-save suspend the disk you're running from
GRUB_CMDLINE_LINUX_DEFAULT="$GRUB_CMDLINE_LINUX_DEFAULT usbcore.autosuspend=-1"
EOF

ESP_UUID=$(findmnt -no UUID /boot/efi)
ROOT_UUID=$(findmnt -no UUID /)
VTOY_UUID=$(lsblk -no UUID,LABEL "$DISK" | awk '$2=="VTOYEFI"{print $1}')
backup /etc/grub.d/41_portable
cat > /etc/grub.d/41_portable <<EOF
#!/bin/sh
cat <<'GRUBEOF'
menuentry 'Ubuntu (safe graphics — nomodeset)' --class ubuntu {
    search --no-floppy --fs-uuid --set=root ${ROOT_UUID}
    linux /boot/vmlinuz root=UUID=${ROOT_UUID} ro nomodeset usbcore.autosuspend=-1
    initrd /boot/initrd.img
}
GRUBEOF
EOF
if [[ -n $VTOY_UUID ]]; then
cat >> /etc/grub.d/41_portable <<EOF
cat <<'GRUBEOF'
menuentry 'Ventoy (ISO menu)' --class efi {
    search --no-floppy --fs-uuid --set=root ${VTOY_UUID}
    chainloader /EFI/BOOT/BOOTX64.EFI
}
GRUBEOF
EOF
fi
chmod +x /etc/grub.d/41_portable

# ---------------------------------------------------------------------------
say "4/9 Removable-media boot path (so ANY machine finds Ubuntu, no BIOS entry needed)"
# shim at \EFI\BOOT\BOOTX64.EFI is what a fresh laptop boots from a USB disk.
if [[ -f /boot/efi/EFI/ubuntu/shimx64.efi ]]; then
  mkdir -p /boot/efi/EFI/BOOT
  backup /boot/efi/EFI/BOOT/BOOTX64.EFI
  cp -f /boot/efi/EFI/ubuntu/shimx64.efi /boot/efi/EFI/BOOT/BOOTX64.EFI
  cp -f /boot/efi/EFI/ubuntu/mmx64.efi   /boot/efi/EFI/BOOT/mmx64.efi
  cp -f /boot/efi/EFI/ubuntu/grubx64.efi /boot/efi/EFI/BOOT/grubx64.efi
  # Remove fallback writer so we don't add NVRAM entries to every host machine
  rm -f /boot/efi/EFI/BOOT/fbx64.efi
fi
# Keep it in sync after every shim/grub update
cat > /etc/apt/apt.conf.d/99-portable-efi <<'EOF'
DPkg::Post-Invoke { "if [ -f /boot/efi/EFI/ubuntu/shimx64.efi ]; then cp -f /boot/efi/EFI/ubuntu/shimx64.efi /boot/efi/EFI/BOOT/BOOTX64.EFI; cp -f /boot/efi/EFI/ubuntu/grubx64.efi /boot/efi/EFI/BOOT/grubx64.efi; cp -f /boot/efi/EFI/ubuntu/mmx64.efi /boot/efi/EFI/BOOT/mmx64.efi; rm -f /boot/efi/EFI/BOOT/fbx64.efi; fi"; };
EOF

# ---------------------------------------------------------------------------
say "5/9 SSD over USB: TRIM passthrough, noatime"
# Enable UNMAP (TRIM) on USB-NVMe bridges that support it (JMicron JMS583, Realtek RTL9210, ASMedia)
cat > /etc/udev/rules.d/50-usb-ssd-trim.rules <<'EOF'
ACTION=="add|change", ATTRS{idVendor}=="152d", ATTRS{idProduct}=="0583", SUBSYSTEM=="scsi_disk", ATTR{provisioning_mode}="unmap"
ACTION=="add|change", ATTRS{idVendor}=="0bda", ATTRS{idProduct}=="9210", SUBSYSTEM=="scsi_disk", ATTR{provisioning_mode}="unmap"
ACTION=="add|change", ATTRS{idVendor}=="174c", ATTRS{idProduct}=="2362", SUBSYSTEM=="scsi_disk", ATTR{provisioning_mode}="unmap"
EOF
udevadm control --reload; udevadm trigger -s scsi_disk -c change || true
systemctl enable --now fstrim.timer
backup /etc/fstab
sed -i -E '/[[:space:]]\/[[:space:]]+ext4[[:space:]]/ { /noatime/! s/(ext4[[:space:]]+)defaults/\1defaults,noatime/ }' /etc/fstab

# ---------------------------------------------------------------------------
say "6/9 Fewer writes, more speed: zram swap, capped journal"
cat > /etc/systemd/zram-generator.conf <<'EOF'
[zram0]
zram-size = min(ram / 2, 8192)
compression-algorithm = zstd
swap-priority = 100
EOF
# keep /swap.img as low-priority overflow only
sed -i -E 's#^(/swap\.img[[:space:]]+none[[:space:]]+swap[[:space:]]+)sw([[:space:]])#\1sw,pri=-2\2#' /etc/fstab
cat > /etc/sysctl.d/99-portable.conf <<'EOF'
vm.swappiness = 100
vm.vfs_cache_pressure = 50
vm.dirty_background_ratio = 5
vm.dirty_ratio = 10
EOF
mkdir -p /etc/systemd/journald.conf.d
cat > /etc/systemd/journald.conf.d/99-portable.conf <<'EOF'
[Journal]
SystemMaxUse=200M
EOF

# ---------------------------------------------------------------------------
say "7/9 Free RAM: kdump"
if [[ $KEEP_KDUMP -eq 0 ]] && dpkg -s kdump-tools &>/dev/null; then
  apt-get purge -y kdump-tools kexec-tools || true
fi

# ---------------------------------------------------------------------------
say "8/9 NVIDIA"
if [[ -n $NVIDIA ]]; then
  # Match the signed-module meta package to the installed kernel flavour (GA or HWE)
  FLAV=generic
  dpkg -s linux-image-generic-hwe-26.04 &>/dev/null && FLAV=generic-hwe-26.04
  if [[ $NVIDIA == open ]]; then
    # newest driver that ALSO has a prebuilt signed module for this kernel flavour
    V=$(apt-cache pkgnames | grep -oE "^linux-modules-nvidia-[0-9]+-open-${FLAV}\$" \
        | sed -E 's/^linux-modules-nvidia-([0-9]+)-.*/\1/' | sort -n | tail -1)
    PKGS="nvidia-driver-${V}-open linux-modules-nvidia-${V}-open-${FLAV}"
  else
    V=580
    PKGS="nvidia-driver-${V} linux-modules-nvidia-${V}-${FLAV}"
  fi
  echo "Installing NVIDIA $V ($NVIDIA) with Canonical-SIGNED prebuilt modules"
  echo "(works with Secure Boot on every machine — no per-laptop MOK enrollment)"
  if [[ -z $V ]] || ! apt-get install -y $PKGS; then
    echo "!! Could not install '$PKGS'. Skipping NVIDIA; the rest still applies."
    echo "!! Later, on the NVIDIA machine, run: sudo ubuntu-drivers install"
  fi
  if dpkg -l | grep -qE '^ii +nvidia-dkms'; then
    echo "!! nvidia-dkms got pulled in. DKMS modules are signed with THIS laptop's MOK"
    echo "!! and will fail on other machines with Secure Boot. Consider: apt purge nvidia-dkms-$V*"
  fi
  # Hybrid laptops: iGPU drives the desktop, dGPU wakes on demand (battery!)
  command -v prime-select >/dev/null && prime-select on-demand || true
  echo 'options nvidia NVreg_PreserveVideoMemoryAllocations=1' > /etc/modprobe.d/nvidia-portable.conf
  systemctl enable nvidia-suspend nvidia-resume nvidia-hibernate 2>/dev/null || true
else
  echo "Skipped (pass --nvidia or --nvidia=legacy). Nouveau/NVK will drive NVIDIA GPUs meanwhile."
fi

# ---------------------------------------------------------------------------
say "9/9 Clock + finalize"
if [[ $LOCAL_RTC -eq 1 ]]; then
  timedatectl set-local-rtc 1 --adjust-system-clock
  echo "Hardware clock now in local time (matches Windows on host machines)."
fi
update-initramfs -u -k all
update-grub

cat <<EOF

Done. Reboot to apply.  Backups: $BK

After reboot, check:
  swapon --show                      # zram0 should be listed, prio 100
  lsblk --discard $DISK              # DISC-MAX non-zero = TRIM works
  cat /proc/cmdline                  # contains usbcore.autosuspend=-1
  vainfo ; vulkaninfo --summary      # GPU acceleration
EOF
