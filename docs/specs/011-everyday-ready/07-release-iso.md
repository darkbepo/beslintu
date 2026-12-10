# 07: Release, stable and the new ISO

Status: done
Blocked by: None
Milestone: M6
Goals: G6, G4, G1

Spec: `docs/specs/011-everyday-ready.md`

## What to build
Release to testing; when ALL PASSED, promote to stable (owner's choice:
without waiting for real-PC checks), rebuild the installer ISO and publish
it on beslintu.polisi.dk with `scripts/site-deploy`.

## Acceptance criteria
- [x] Released to testing (ALL PASSED) and promoted to stable
- [x] ISO rebuilt with the new stable packages; `tests/iso-check` passes
- [x] Site serves the new ISO and its SHA-256
- [x] M6 `- Status: done`

## Comments
- 2026-12-10: 2026.12.10.3 released to testing and promoted to stable (both ALL PASSED). ISO rebuilt with it (6.1G); `tests/iso-check` ALL PASSED (21 checks). Site checked live: the ISO is 6,482,034,688 bytes and the served SHA-256 (a3867f0b…) matches the local one.
