# ubuntu-setup

Scripts that turn a stock Ubuntu 26.04 install on a portable external NVMe
(Samsung 960 EVO in a JMicron JMS583 USB enclosure, with Ventoy alongside) into
a system that boots and runs well on any Intel / AMD / NVIDIA machine.

- `portable-optimize.sh`: drivers, generic initramfs, GRUB menu, removable-media
  boot path, TRIM, zram, NVIDIA (signed modules).
- `portable-fixes.sh`: apt timeouts, SSD health, hibernation off, then runs
  `install-apps.sh`.
- `install-apps.sh`: Brave, Discord, Parsec, AnyDesk; Firefox removed.
- `wallpaper.py`, `wallpaper_v2.py`: generated black-and-red eclipse wallpaper.

Vision: _TBD_ (see `docs/GOALS.md`).
