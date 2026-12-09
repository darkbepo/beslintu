# 01: Build script, answer file and ISO check

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-09 09:57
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
- [ ] `scripts/build-iso` writes `out/beslintu-26.04.x-amd64.iso`
- [ ] `tests/iso-check` passes on it (answer file, packages, keyring, boot records same as stock)
- [ ] The answer file stays covered by `tests/answer-files.py`
- [ ] `xorriso` logged in DECISIONS

## Comments
