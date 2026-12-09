# 03: Double-click Windows games

Status: done
Blocked by: 01
Milestone: M5
Goals: G5

Spec: `docs/specs/010-gaming.md`

## What to build
The `vendor-apps` helper installs umu-launcher (its `umu-launcher` and
`python3-umu-launcher` release `.deb`s built for resolute) the first time and
keeps it current. A Beslintu launcher becomes the default handler for Windows
programs (`.exe`, `.msi`): it runs the file with umu-launcher and GameMode in
one prefix per user under the user's home games folder, with no dialog. After
each run it turns new Start-menu shortcuts in the prefix into Beslintu
app-menu entries and removes entries whose program is gone. When a program
can't start it shows one plain notification and keeps a log in the prefix.

## Acceptance criteria
- [x] Container test: umu-launcher installed once, kept current, not reinstalled after removal; the launcher is the default handler for `.exe` and `.msi`
- [x] Runner test (fake `umu-run`, fake prefix): uses the per-user prefix; makes app-menu entries for new Start-menu shortcuts and removes stale ones; shows the failure notification and writes the log
- [x] A double-clicked file starts with no dialog on the normal path

## Comments
- 2026-12-09 (Claude Code): Built in 28f6bbf. A real umu run here showed umu-launcher looks up Proton through GitHub's API (refused on this network), so the helper now keeps one GE-Proton per machine, checked against its release checksum, and the runner points umu at it (decision 0031). Ubuntu blocks Proton's container unless a program has an AppArmor profile, as Ubuntu's own Steam profile does, so beslintu-games ships one for umu-run (decision 0032). Runner test: 24 checks, mutation-checked. A real game run with Proton wasn't possible from here (the permission check blocked downloading and running Proton), so ticket 05 is the first real run.
