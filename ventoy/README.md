# Ventoy install menu

Files for the Ventoy partition on the dev-disk enclosure. `scripts/ventoy-setup`
copies them there and adds them to Ventoy's `ventoy/ventoy.json`.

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
| `beslintu-main.yaml` | Beslintu, stable channel (clients) |
| `beslintu-dev.yaml` | Beslintu, testing channel, plus `beslintu-portable` |

The Beslintu choices ask for language, keyboard, network (Wi-Fi), the target disk and the user
account, then do the rest: timezone from location, third-party drivers and
codecs, and at the end the published `bootstrap.sh` inside the new system. If
that fails (no internet), `beslintu-firstboot.service` retries at every boot
(every 5 minutes while running) and removes itself once Beslintu is set up. The
install log is `/var/log/beslintu-install.log`.

No passwords are stored here; the installer asks for them.
