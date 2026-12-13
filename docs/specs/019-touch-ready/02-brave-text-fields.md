# 02: Brave reports text fields, so tapping one opens the keyboard

Status: done
Blocked by: None
Milestone: M13
Goals: G9, G2

## What
Turn on Brave's Wayland text-input support as a Beslintu default the user can override. Find which flags work with Brave's current version and where Brave reads them; if it can't report focus, stop and tell the owner.

## Done when
- [x] Brave reports focus on a text field (Main.inputMethod sees it): it does by default.
- [x] ~~acceptance.sh checks the default is installed~~: no default needed (see comment).

## Comments

2026-12-13: Brave 1.101 runs on Wayland by itself and already reports focused
fields through text-input; no flags needed, so nothing is installed for it.
`tests/headless-shell/run brave` checks that, and that a touch tap on a field
opens the floating keyboard (it guards against regressions; Brave was never
opened on the Ally, so the reported failures were the shell screens fixed in
01).
