# 01: The update command

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-11 11:20
Milestone: M9
Goals: G1, G2

## What to build
`/usr/lib/beslintu/update-now` (python3, root, in `beslintu-base`) plus the
polkit action `org.beslintu.update` (`auth_admin_keep`). It runs the apt,
install helper and snap steps and prints one event per line on stdout:

| Line | Meaning |
|------|---------|
| `step apt\|helper\|snap` | a step starts |
| `status <text>` | what it does now, in plain words |
| `progress <0-100>` | whole run |
| `log <text>` | a line of the commands' output |
| `removals <pkg> <pkg>…` | the upgrade would remove these; the run stops, exit 3 |
| `result apt\|helper\|snap ok\|failed\|skipped <count>` | a step ends |
| `restart` | `/run/reboot-required` exists |
| `end ok\|failed <count>` | last line |

Options: `--allow-removals` (full upgrade even with removals),
`--keep-installed` (upgrade without removals). Exit 0 all ok, 1 a step
failed, 3 removals need an answer.

## Acceptance criteria
- [ ] Step order apt, helper, snap; a failed step doesn't stop the rest
- [ ] Removals stop before installing, unless one of the two options is given
- [ ] Waits (up to 10 minutes) with a status line while apt's lock is held
- [ ] Missing snapd or `beslintu-apps` skips that step
- [ ] Count, restart and end lines right; `tests/update-now.py` passes

## Comments
