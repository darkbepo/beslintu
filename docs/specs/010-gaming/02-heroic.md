# 02: Heroic for Epic, GOG and Amazon games

Status: done
Blocked by: 01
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
- [x] Container test: the helper installs Heroic once, updates it when a newer release appears, and doesn't reinstall it after removal (with a fake release server, as Discord's and Parsec's checks do)
- [x] The helper never fails when GitHub can't be reached; it logs and tries again
- [ ] Games started from Heroic run with GameMode by default (not done, see comments)

## Comments
- 2026-12-09 (Claude Code): Built in 28f6bbf; the container test installs the real Heroic 2.22.4 from GitHub. Not done: GameMode by default in Heroic. Its setting lives in Heroic's own config file, which Beslintu would have to write before Heroic's first start, and that's not checked (decision 0031). GameMode can be turned on in Heroic's settings per game or for all games.
