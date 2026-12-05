# 01: Signed repo working end to end on this PC

Status: done
Blocked by: None
Milestone: M1
Goals: G1, G2

Spec: `docs/specs/001-update-pipeline.md`

## What to build
A tracer bullet through the whole pipeline, locally: a minimal `beslintu-base`
(only the Beslintu apt source, keyring and version file) is built, signed into a
local repo, installed by `bootstrap.sh` in a fresh Ubuntu 26.04 container, and
verified by the container test.

## Acceptance criteria
- [x] Build tools (`debhelper`, `reprepro`, `podman`) installed by the owner; decision 0008 logged
- [x] Beslintu signing key (RSA 4096, no expiry) exists on the PC; backup instructions written and the owner has made the backup
- [x] `build` produces a date-versioned `beslintu-base` from a single `beslintu` source package
- [x] A local signed repo with `resolute-testing` and `resolute-stable` suites
- [x] `bootstrap.sh --channel testing|stable` installs base, refreshes apt and installs the rest, non-interactively
- [x] Container test: fresh install passes, `apt update` verifies the signature, a tampered repo fails
- [x] Purge leaves no Beslintu files in `/etc`

## Comments
- 2026-12-05: Key `51AFDFB50C8E1CDF0C5A8FC4CB68921A059E002C` created; `2026.12.05.2` released to local `resolute-testing`, all 12 container checks pass with the real key (`.1` was stopped by the test: candidate repo dir was not readable by apt's sandbox user). Waiting only on the owner's off-disk key backup.
- 2026-12-05: Key backed up to a dedicated USB stick (label BESLINTU-KEY): private key, revocation certificate, public key, README. Verified readable. Ticket closed.
