# 02: Release and owner check

Status: done
Blocked by: None
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/008-last-ubuntu-rows.md`

## What to build
Release to testing (`scripts/release`, the owner types the gpg passphrase),
update the dev disk, and check with a throwaway user.

## Acceptance criteria
- [x] Release test ends with ALL PASSED; on testing
- [x] `ssh localhost` on the dev disk shows the Beslintu line
- [x] Owner: a new user's first login shows no Pro or Insights page and the eclipse logo (then the user is removed)

## Comments
- 2026-12-09 (Claude Code): Released as 2026.12.09.3 (with the Ventoy default-boot change), ALL PASSED, on testing.
- 2026-12-09 (Claude Code): Dev disk on 2026.12.09.3; its message shows the Beslintu line. It also says "Expanded Security Maintenance for Applications is enabled", from apt-check, because this disk is attached to Ubuntu Pro: a true status line, left as is.
- 2026-12-09 (Claude Code): The owner logged in as a new user: the welcome worked perfectly (no Pro or Insights page, eclipse logo).
