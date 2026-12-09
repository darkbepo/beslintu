# 02: Release and owner check

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-09 01:48
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/008-last-ubuntu-rows.md`

## What to build
Release to testing (`scripts/release`, the owner types the gpg passphrase),
update the dev disk, and check with a throwaway user.

## Acceptance criteria
- [x] Release test ends with ALL PASSED; on testing
- [ ] `ssh localhost` on the dev disk shows the Beslintu line
- [ ] Owner: a new user's first login shows no Pro or Insights page and the eclipse logo (then the user is removed)

## Comments
- 2026-12-09 (Claude Code): Released as 2026.12.09.3 (with the Ventoy default-boot change), ALL PASSED, on testing.
