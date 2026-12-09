# 03: Double-click Windows games

Status: in-progress
Blocked by: 01
Claimed by: Claude Code · manly-nvme · 2026-12-09 22:49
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
- [ ] Container test: umu-launcher installed once, kept current, not reinstalled after removal; the launcher is the default handler for `.exe` and `.msi`
- [ ] Runner test (fake `umu-run`, fake prefix): uses the per-user prefix; makes app-menu entries for new Start-menu shortcuts and removes stale ones; shows the failure notification and writes the log
- [ ] A double-clicked file starts with no dialog on the normal path
