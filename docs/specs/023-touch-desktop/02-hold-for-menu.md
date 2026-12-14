# 02: Hold for the menu (patch to Ubuntu's desktop icons)

Status: done
Blocked by: None
Milestone: M13
Goals: G9, G2

## What
A touch-only GTK 3 long press on DING's icons and desktop opens the same menus as the right button. `/usr/lib/beslintu/ding-touch` applies the patch only if it fits, from a dpkg trigger and postinst, keeps Ubuntu's files, and `--remove` puts them back.

## Done when
- [x] tests/ding-touch.sh: applies to the real files, parses, idempotent, a changed file left untouched, --remove restores exactly.
- [x] Trigger, postinst and prerm wired; container checks; purge leaves nothing.

## Comments
- 2026-12-14: Done. tests/ding-touch.sh: 15 checks, on this PC's DING and on Ubuntu's downloaded gnome-shell-ubuntu-extensions 50.26.04.8ubuntu (the Ally's version). A GTK gesture was not used: it would switch the widgets to raw touch events and could break tap and drag. Whether the menu stays open when the finger lifts is for the Ally check (03).
