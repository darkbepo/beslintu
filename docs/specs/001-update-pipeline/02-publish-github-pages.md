# 02: Publish to GitHub Pages

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-05 15:13
Milestone: M1
Goals: G1

Spec: `docs/specs/001-update-pipeline.md`

## What to build
The local repo goes online: public `darkbepo/beslintu`, apt repo on GitHub Pages
from `gh-pages`, `release` publishes to testing after the container test passes,
`promote` copies testing to stable. The bootstrap is served from Pages.

## Acceptance criteria
- [ ] Owner's go-ahead given before creating the GitHub repo and the first push
- [ ] Public `darkbepo/beslintu` with `main` pushed and Pages serving `gh-pages`
- [ ] `release` refuses uncommitted changes, runs the container test and publishes nothing on failure
- [ ] `release` publishes to `resolute-testing` and pushes `gh-pages`
- [ ] `promote` copies testing versions to `resolute-stable` and pushes
- [ ] Container test passes against the live Pages URL with the bootstrap fetched from Pages

## Comments
