# 01: Steam on every family install

Status: done
Blocked by: None
Milestone: M5
Goals: G5, G1, G2

Spec: `docs/specs/010-gaming.md`

## What to build
A new removable `beslintu-games` package, Recommended by `beslintu-desktop`.
It ships Valve's apt repo source and Beslintu's own copy of Valve's signing
key (like Brave's and AnyDesk's), turns on the i386 architecture once when it
is installed, and pulls in GameMode. The `vendor-apps` helper installs
`steam-launcher` and `steam-libs-i386` from Valve's repo the first time and
never reinstalls them after the user removes Steam. After the first login
online, Steam is in the app menu. Add the package to DESIGN.md and a decision
to DECISIONS.md (Steam repo, i386, games package).

## Acceptance criteria
- [x] `beslintu-games` builds with the other packages and is Recommended by `beslintu-desktop`
- [x] Container test: Valve's repo and key present, i386 on, GameMode installed
- [x] Container test: the helper installs Steam once and doesn't reinstall it after removal
- [x] Container test: removing `beslintu-games` leaves the rest of Beslintu working
- [x] Upgrade from the published repo passes (2026.12.09.3 to .5 in `scripts/release`)
- [x] Removing the package leaves i386 on (logged in the decision)
- [x] DESIGN.md and DECISIONS.md updated in the same commit

## Comments
- 2026-12-09 (Claude Code): Built in 28f6bbf. The helper (not a maintainer script) turns on i386, because dpkg holds its lock during postinst. Beslintu's copy of Valve's source and key is used only for the first install: Steam's own package adds the same repo with its own key, and two copies would make apt refuse to run. The helper also installs beslintu-games once on machines from before it, so the dev disk and family PCs get it with the next update. Container test (test key, fresh install path) ALL PASSED; the upgrade-from-published path runs in `scripts/release` with the real key.
