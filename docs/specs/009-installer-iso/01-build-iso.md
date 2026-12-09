# 01: Build script, answer file and ISO check

Status: done
Blocked by: None
Milestone: M4
Goals: G4

Spec: `docs/specs/009-installer-iso.md`

## What to build
`scripts/build-iso [STOCK_ISO]`: repack the stock 26.04.x desktop ISO with
`xorriso` (boot setup replayed), adding `autoinstall.yaml` (from
`beslintu-main.yaml`, now in `iso/`) and `/beslintu/` with the stable
base and look packages and the keyring. The answer file installs them from
the ISO and writes the stable source; the first-boot service adds the rest
online. `tests/iso-check ISO` checks the contents and boot records.

## Acceptance criteria
- [x] `scripts/build-iso` writes `out/beslintu-26.04.x-amd64.iso`
- [x] `tests/iso-check` passes on it (answer file, packages, keyring, boot records same as stock)
- [x] The answer file stays covered by `tests/answer-files.py`
- [x] `xorriso` logged in DECISIONS

## Comments
- 2026-12-09 (Claude Code): Builds in about 35 s; the only package the ISO's
  system lacks is systemd-zram-generator. `tests/iso-check` passes (boot
  records match Ubuntu's apart from positions, IDs and its empty "Gap1"
  padding partition). Whether the installer reads `/autoinstall.yaml` from
  the ISO is checked in ticket 03.
