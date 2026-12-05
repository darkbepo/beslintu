# 01: Signed repo working end to end on this PC

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-05 10:37
Milestone: M1
Goals: G1, G2

Spec: `docs/specs/001-update-pipeline.md`

## What to build
A tracer bullet through the whole pipeline, locally: a minimal `beslintu-base`
(only the Beslintu apt source, keyring and version file) is built, signed into a
local repo, installed by `bootstrap.sh` in a fresh Ubuntu 26.04 container, and
verified by the container test.

## Acceptance criteria
- [ ] Build tools (`debhelper`, `reprepro`, `podman`) installed by the owner; decision 0008 logged
- [ ] Beslintu signing key (RSA 4096, no expiry) exists on the PC; backup instructions written and the owner has made the backup
- [ ] `build` produces a date-versioned `beslintu-base` from a single `beslintu` source package
- [ ] A local signed repo with `resolute-testing` and `resolute-stable` suites
- [ ] `bootstrap.sh --channel testing|stable` installs base, refreshes apt and installs the rest, non-interactively
- [ ] Container test: fresh install passes, `apt update` verifies the signature, a tampered repo fails
- [ ] Purge leaves no Beslintu files in `/etc`

## Comments
