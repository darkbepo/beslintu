# 02: Heroic for Epic, GOG and Amazon games

Status: in-progress
Blocked by: 01
Claimed by: Claude Code · manly-nvme · 2026-12-09 22:49
Milestone: M5
Goals: G5, G1

Spec: `docs/specs/010-gaming.md`

## What to build
The `vendor-apps` helper installs Heroic Games Launcher from its GitHub
release `.deb` the first time and keeps it current, like Discord and Parsec;
a user who removes Heroic doesn't get it back. The newest version is found
from the releases page redirect, not GitHub's API (refused from some
networks). Heroic's games start through GameMode by default.

## Acceptance criteria
- [ ] Container test: the helper installs Heroic once, updates it when a newer release appears, and doesn't reinstall it after removal (with a fake release server, as Discord's and Parsec's checks do)
- [ ] The helper never fails when GitHub can't be reached; it logs and tries again
- [ ] Games started from Heroic run with GameMode by default
