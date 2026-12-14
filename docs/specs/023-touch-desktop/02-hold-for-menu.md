# 02: Hold for the menu (patch to Ubuntu's desktop icons)

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-14 22:25
Milestone: M13
Goals: G9, G2

## What
A touch-only GTK 3 long press on DING's icons and desktop opens the same menus as the right button. `/usr/lib/beslintu/ding-touch` applies the patch only if it fits, from a dpkg trigger and postinst, keeps Ubuntu's files, and `--remove` puts them back.

## Done when
- [ ] tests/ding-touch.sh: applies to the real files, parses, idempotent, a changed file left untouched, --remove restores exactly.
- [ ] Trigger, postinst and prerm wired; container checks; purge leaves nothing.

## Comments
