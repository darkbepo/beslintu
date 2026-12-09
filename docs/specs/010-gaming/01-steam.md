# 01: Steam on every family install

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-09 22:49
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
- [ ] `beslintu-games` builds with the other packages and is Recommended by `beslintu-desktop`
- [ ] Container test: Valve's repo and key present, i386 on, GameMode installed
- [ ] Container test: the helper installs Steam once and doesn't reinstall it after removal
- [ ] Container test: removing `beslintu-games` leaves the rest of Beslintu working; upgrade from the published repo passes
- [ ] Removing the package leaves i386 on (logged in the decision)
- [ ] DESIGN.md and DECISIONS.md updated in the same commit
