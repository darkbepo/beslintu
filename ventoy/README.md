# Ventoy install menu

Files for the Ventoy partition on the dev-disk enclosure. `scripts/ventoy-setup`
copies them there and adds them to Ventoy's `ventoy/ventoy.json`.

Keep ISOs in the partition's `ISO` folder; Ventoy then lists only that folder.
Booting `ubuntu-26.04.x-desktop-amd64.iso` from Ventoy offers:

| Choice | Result |
|--------|--------|
| Boot without auto installation template | Plain Ubuntu installer |
| `beslintu-family-machine.yaml` | Beslintu, stable channel (clients) |
| `beslintu-dev-disk.yaml` | Beslintu, testing channel, plus `beslintu-portable` |

The Beslintu choices ask for language, keyboard, network (Wi-Fi), the target disk and the user
account, then do the rest: timezone from location, third-party drivers and
codecs, and at the end the published `bootstrap.sh` inside the new system. If
that fails (no internet), `beslintu-firstboot.service` retries at every boot
(every 5 minutes while running) and removes itself once Beslintu is set up. The
install log is `/var/log/beslintu-install.log`.

No passwords are stored here; the installer asks for them.
