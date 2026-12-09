# 04: Ventoy route and docs

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-09 10:22
Milestone: M4
Goals: G4

Spec: `docs/specs/009-installer-iso.md`

## What to build
`beslintu-main.yaml` leaves Ventoy's menu; the stock ISO offers only
`beslintu-dev.yaml`; the Beslintu ISO boots from Ventoy with no auto-install
menu. README, `ventoy/README.md`, DESIGN and HANDOFF describe the new route.

## Acceptance criteria
- [ ] `scripts/ventoy-setup` and its test updated
- [ ] Beslintu ISO boots from Ventoy without the auto-install menu
- [ ] Docs describe the route

## Comments
