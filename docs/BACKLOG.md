# Backlog

Newest at the top. Format: `- [source, YYYY-MM-DD] item`

- [spec 002 ticket 03, 2026-12-06] The installer preselects the first disk, often the enclosure (sda) on NVMe machines. Option: early command that picks the internal disk automatically, or hides the Ventoy disk.
- [grill M2, 2026-12-06] Status reporting from clients (Beslintu version, last successful update) to somewhere the owner can see, without secrets on the machines.
- [ticket 06, 2026-12-05] beslintu-portable: consider GRUB_DISABLE_OS_PROBER=true. os-prober adds the current host's other systems (e.g. this laptop's Windows) to the portable disk's boot menu, where they're wrong on every other machine.
- [ticket 03, 2026-12-05] Decide whether base should remove kdump-tools (frees ~512 MB RAM) and recommend vainfo/vulkan-tools/mesa-utils, as portable-optimize.sh did.
- [owner, 2026-12-05] Warn (e.g. at login or in bootstrap) when the root disk is on USB but `beslintu-portable` isn't installed.
- [grill, 2026-12-05] Upgrade path to Ubuntu 28.04 LTS once 28.04.1 is out (new suites, own milestone).
- [grill, 2026-12-05] Drift check: list `/etc` changes on the dev disk not owned by any package.
