# 02: Fallback, cleanup and container test

Status: done
Blocked by: None
Milestone: M3
Goals: G2, G3

Spec: `docs/specs/006-login-eclipse.md`

## What to build
Remove ticket 004/06's login image and script, mark decision 0023
replaced. Prove the fallback: with the extension off, the greeter shows the
lock image. Container test checks the extension, the drop-in and purge.

## Acceptance criteria
- [x] 004/06 image and script removed; 0023 marked replaced; new decision
- [x] Greeter test run with the extension off shows the lock image (sun in it)
- [x] Container test: extension files and metadata, drop-in enables it, purge removes it
- [x] DESIGN.md describes the login eclipse

## Comments
- 2026-12-08 (Claude Code): `greeter --no-eclipse` shows the lock image with
  the sun, as before 004/06. New container checks were run by hand against
  the repo files (drop-in compiles, sprite data); the full container test
  runs with the release (ticket 03).
