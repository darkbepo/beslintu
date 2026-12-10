# 005: SSH card on the dev disk

Status: in-progress
Blocked by: None
Milestone: none (owner request, dev-disk tool)
Goals: none

## Problem Statement
The owner keeps several machines in `~/.ssh/config` (build box, Surface, Mac
mini) and wants to reach any of them in one click from the dev disk. When
asking Claude to work on one of them, the owner also needs to know the exact
name to say.

## Solution
A second card on the desktop of the dev disk only (`beslintu-portable`),
under the status card and in the same style, titled "SSH". One row per `Host`
alias in `~/.ssh/config` (and files it `Include`s); wildcard patterns are
skipped. Each row shows the alias large (that is the name to tell Claude:
"ssh macmini" is exactly what Claude runs) and `user@hostname` small, with a
dot: green when the host's SSH port answers, grey when it doesn't. The check
is a TCP connect every minute, no login; hosts behind a ProxyJump or
ProxyCommand get no dot.

- Click: a terminal opens already connected (`xdg-terminal-exec ssh <alias>`,
  Ptyxis on Ubuntu 26.04).
- Right-click: copies `ssh <alias>` to the clipboard.
- New or removed hosts show up when `~/.ssh/config` changes, without a restart.
- The card sits just above the desktop-icons window (DING) and below every
  normal window, so it takes clicks on the desktop and windows cover it.
- On for the dev disk's users through the look login script (once, so turning
  it off in Extensions sticks); family machines never get it.

## Hiding hosts (added 2026-12-08)
Right-click on a row opens a menu: "Copy “ssh <alias>”", "Hide from card",
"Edit SSH hosts…" (opens `~/.ssh/config` in the text editor). Hiding keeps
the host in `~/.ssh/config`, so `ssh <alias>` keeps working; the card only
skips it. Hidden aliases live one per line in
`~/.config/beslintu/ssh-card-hidden`. A small "N hidden" line at the bottom of
the card opens a menu that shows each hidden host again. A hidden alias that
no longer exists in the config is not counted.

## Rename, and one row per machine (added 2026-12-10)
**One row per machine.** The owner's home and Tailscale addresses of a
machine are now one `Host` in `~/.ssh/config`: a `Match originalhost <alias>
exec "nc -z -w 1 <home address> <port>"` block before it sets the home
address when that answers, and the `Host` block's own `HostName` is the
Tailscale address (done by hand in the config; the -lan/-ts aliases are
gone). The card already lists one row for it, since `Match` lines are no
host. Change: the card runs `ssh -G` again before every minute's check,
so the address under the name and the dot follow whichever one ssh would
use now (at home, then away).

**Rename.** The right-click menu gets "Rename…": a small dialog with the
current name, OK only for a valid new name (letters, digits, `.`, `_`, `-`;
not one that already exists). It renames the alias itself, so `ssh <new>`
works in a terminal and that is the name to tell Claude:
- the `Host` line's word and any `Match originalhost` word for it, in the
  file that defines it (`~/.ssh/config` or an Include);
- the file is written atomically, a copy kept as `<file>.bak-card`;
- a hidden alias stays hidden under its new name.
Nothing else in the config changes (comments, order, other hosts).

Test seams: `renameHost(text, old, new)` and `validName(name, existing)`
in the pure `hosts.js`, tested with gjs (Host lines with several names,
`Host=x` form, quoted names, comments, Match lines, a name that is only a
prefix of another, untouched other lines). The dialog and re-resolving
are checked in the headless shell (`tests/headless-shell/run ssh`): rename
a host there against a copy of the config, read the file back.

## Acceptance criteria
- [ ] Extension `ssh-card@beslintu.github.io` in beslintu-portable; parsing in
      a pure module tested with gjs in the release test
- [ ] Rows from `~/.ssh/config` and its Includes; wildcards skipped
- [ ] Click opens a terminal connected to the host; right-click copies `ssh <alias>`
- [ ] Reachability dot, every minute, no login; none for ProxyJump hosts
- [ ] Under the status card; clickable with DING running; windows cover it
- [ ] Headless shell screenshot; release; checked by the owner on the dev disk
- [x] Right-click menu: copy, hide, edit; "N hidden" brings hosts back; hidden list logic tested with gjs
- [x] Rename from the menu renames the alias (Host and Match lines); tested with gjs and in the headless shell
- [x] Address and dot re-resolved every minute (home vs Tailscale)

## Comments
- 2026-12-07 (Claude Code): Design agreed with the owner: desktop card,
  reachability dot, alias large with user@host small.
- 2026-12-08 (Claude Code): Owner asked for an easy way to remove unused
  hosts; agreed: hide from a right-click menu (not delete), "N hidden" to
  bring them back, and an Edit SSH hosts… entry.
- 2026-12-10 (Claude Code): Owner asked to rename hosts and to have home and
  Tailscale addresses as one row. Agreed: renaming renames the alias itself;
  pairs combined in ~/.ssh/config with a Match exec block (done by hand for
  macmini and rp2-build). Built: Rename… dialog (refuses taken or invalid
  names), 34 gjs checks (4 deliberate bugs caught), rename scenario in the
  headless shell on a throwaway home. Found and fixed on the way: the minute
  check could touch rows a reload had just removed; a reload now draws at
  once with each host's last address.
