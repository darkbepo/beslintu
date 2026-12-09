# 02: Release and owner check

Status: ready-for-agent
Blocked by: 01
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/008-last-ubuntu-rows.md`

## What to build
Release to testing (`scripts/release`, the owner types the gpg passphrase),
update the dev disk, and check with a throwaway user.

## Acceptance criteria
- [ ] Release test ends with ALL PASSED; on testing
- [ ] `ssh localhost` on the dev disk shows the Beslintu line
- [ ] Owner: a new user's first login shows no Pro or Insights page and the eclipse logo (then the user is removed)

## Comments
