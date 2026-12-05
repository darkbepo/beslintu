# Beslintu

Beslintu is a personal OS built on Ubuntu 26.04 LTS. The portable NVMe disk is
the development machine; changes made here are packaged, published to Beslintu's
own apt repo, and arrive on every other Beslintu machine as ordinary system
updates. See `docs/DESIGN.md` and `docs/MILESTONES.md`.

Until M1 moves them into packages, the original setup scripts live here:
- `portable-optimize.sh`: drivers, generic initramfs, GRUB menu, removable-media
  boot path, TRIM, zram, NVIDIA (signed modules).
- `portable-fixes.sh`: apt timeouts, SSD health, hibernation off, then runs
  `install-apps.sh`.
- `install-apps.sh`: Brave, Discord, Parsec, AnyDesk; Firefox removed.
- `wallpaper.py`, `wallpaper_v2.py`: generated black-and-red eclipse wallpaper.

Beslintu is not affiliated with or endorsed by Canonical. Ubuntu is a
trademark of Canonical Ltd.

## Making a release

```
scripts/keygen      # once: creates the signing key, prints how to back it up
scripts/build       # packages into out/ (version YYYY.MM.DD.N)
scripts/release     # build, container test, publish to resolute-testing
```

`scripts/test DIR` runs the acceptance test (`tests/acceptance.sh`) against any
repo directory in a fresh Ubuntu 26.04 container.

**Signing key backup.** The private key must also live somewhere that is not
the dev disk (separate USB stick, or the password manager):

```
gpg --armor --export-secret-keys "$(cat keys/fingerprint)" > /path/to/usb/beslintu-signing-key.asc
```

To restore on a new PC: `gpg --import beslintu-signing-key.asc`.
