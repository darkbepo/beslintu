# 03: Container test, docs and release

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-11 11:39
Milestone: M9
Goals: G1, G2

## What to build
Acceptance-test checks: the real command upgrades the container from the
published version and a second run reports nothing new; polkit action is
`auth_admin_keep`; Software Updater hidden and back. DESIGN.md and
DECISIONS.md. Release, then the owner updates the desktop with it.

## Acceptance criteria
- [ ] Container checks pass in the release test
- [ ] DESIGN.md and DECISIONS.md updated
- [ ] Released; the owner updates the desktop with the Beslintu Updater

## Comments
