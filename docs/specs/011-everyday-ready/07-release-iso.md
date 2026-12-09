# 07: Release, stable and the new ISO

Status: ready-for-agent
Blocked by: 01, 02, 03, 04, 05, 06
Milestone: M6
Goals: G6, G4, G1

Spec: `docs/specs/011-everyday-ready.md`

## What to build
Release to testing; when ALL PASSED, promote to stable (owner's choice:
without waiting for real-PC checks), rebuild the installer ISO and publish
it on beslintu.polisi.dk with `scripts/site-deploy`.

## Acceptance criteria
- [ ] Released to testing (ALL PASSED) and promoted to stable
- [ ] ISO rebuilt with the new stable packages; `tests/iso-check` passes
- [ ] Site serves the new ISO and its SHA-256
- [ ] M6 `- Status: done`
