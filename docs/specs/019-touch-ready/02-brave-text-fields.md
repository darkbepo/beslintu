# 02: Brave reports text fields, so tapping one opens the keyboard

Status: ready-for-agent
Blocked by: None
Milestone: M13
Goals: G9, G2

## What
Turn on Brave's Wayland text-input support as a Beslintu default the user can override. Find which flags work with Brave's current version and where Brave reads them; if it can't report focus, stop and tell the owner.

## Done when
- [ ] On this laptop, Brave reports focus on a text field (Main.inputMethod sees it) with the default.
- [ ] acceptance.sh checks the default is installed.

## Comments
