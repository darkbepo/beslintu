# Ventoy install menu

Files for the Ventoy partition on the dev-disk enclosure. `scripts/ventoy-setup`
copies them there and adds them to Ventoy's `ventoy/ventoy.json`.

Family machines are installed from the Beslintu installer ISO
(`beslintu-26.04.x-amd64.iso`, made by `scripts/build-iso`, which also copies
it into the `ISO` folder). It carries its own answer file (`iso/autoinstall.yaml`),
so Ventoy just boots it: "Install Beslintu", then language, keyboard,
network, disk and user. On "Choose where to install", switch the drive to
the PC's own disk: the installer can't tell that the enclosure is the boot
medium, so it pre-selects the enclosure's disk. The same goes for
`beslintu-dev.yaml` below. The stock Ubuntu ISO stays for new dev disks.

Keep ISOs in the partition's `ISO` folder; Ventoy then lists only that folder.

On a disk that also holds Beslintu (the dev disk), Ventoy starts Beslintu
after 3 seconds; press Esc for the ISO list. A PC that has never seen the disk
starts Ventoy first, so this is how Beslintu boots there. The entry lives in
Ventoy's F6 menu (`ventoy/ventoy_grub.cfg`, written by `scripts/ventoy-setup`,
tested by `tests/ventoy-setup`) and finds Beslintu's EFI boot partition by its
ID; run `scripts/ventoy-setup` again after reinstalling Beslintu on the disk.
Booting `ubuntu-26.04.x-desktop-amd64.iso` from Ventoy offers:

| Choice | Result |
|--------|--------|
| Boot without auto installation template | Plain Ubuntu installer |
| `beslintu-dev.yaml` | Beslintu, testing channel, plus `beslintu-portable` |

The Beslintu choice asks for language, keyboard, network (Wi-Fi), the target disk and the user
account, then do the rest: timezone from location, third-party drivers and
codecs, and at the end the published `bootstrap.sh` inside the new system. If
that fails (no internet), `beslintu-firstboot.service` retries at every boot
(every 5 minutes while running) and removes itself once Beslintu is set up. The
install log is `/var/log/beslintu-install.log`.

No passwords are stored here; the installer asks for them.
