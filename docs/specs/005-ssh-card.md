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

## Acceptance criteria
- [ ] Extension `ssh-card@beslintu.github.io` in beslintu-portable; parsing in
      a pure module tested with gjs in the release test
- [ ] Rows from `~/.ssh/config` and its Includes; wildcards skipped
- [ ] Click opens a terminal connected to the host; right-click copies `ssh <alias>`
- [ ] Reachability dot, every minute, no login; none for ProxyJump hosts
- [ ] Under the status card; clickable with DING running; windows cover it
- [ ] Headless shell screenshot; release; checked by the owner on the dev disk

## Comments
- 2026-12-07 (Claude Code): Design agreed with the owner: desktop card,
  reachability dot, alias large with user@host small.
