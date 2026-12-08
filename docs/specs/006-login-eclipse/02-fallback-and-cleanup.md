# 02: Fallback, cleanup and container test

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-08 20:40
Milestone: M3
Goals: G2, G3

Spec: `docs/specs/006-login-eclipse.md`

## What to build
Remove ticket 004/06's login image and script, mark decision 0023
replaced. Prove the fallback: with the extension off, the greeter shows the
lock image. Container test checks the extension, the drop-in and purge.

## Acceptance criteria
- [ ] 004/06 image and script removed; 0023 marked replaced; new decision
- [ ] Greeter test run with the extension off shows the lock image (sun in it)
- [ ] Container test: extension files and metadata, drop-in enables it, purge removes it
- [ ] DESIGN.md describes the login eclipse

## Comments
