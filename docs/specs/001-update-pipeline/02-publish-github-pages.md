# 02: Publish to GitHub Pages

Status: done
Blocked by: None
Milestone: M1
Goals: G1

Spec: `docs/specs/001-update-pipeline.md`

## What to build
The local repo goes online: public `darkbepo/beslintu`, apt repo on GitHub Pages
from `gh-pages`, `release` publishes to testing after the container test passes,
`promote` copies testing to stable. The bootstrap is served from Pages.

## Acceptance criteria
- [x] Owner's go-ahead given before creating the GitHub repo and the first push
- [x] Public `darkbepo/beslintu` with `main` pushed and Pages serving `gh-pages`
- [x] `release` refuses uncommitted changes, runs the container test and publishes nothing on failure
- [x] `release` publishes to `resolute-testing` and pushes `gh-pages`
- [x] `promote` copies testing versions to `resolute-stable` and pushes
- [x] Container test passes against the live Pages URL with the bootstrap fetched from Pages

## Comments
- 2026-12-05: Done. Pages serves https://darkbepo.github.io/beslintu/. Release
  2026.12.05.2 was published to testing and promoted to stable. The live
  container test (`scripts/test --live testing|stable`) passes on both channels.
  Note: the Pages CDN caches for about 10 minutes, so a machine updating right
  after a publish can briefly see a hash mismatch. It clears up on the next update.
