# 01: Keyboard survives lock and unlock, and is on the lock and login screens

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-13 21:20
Milestone: M13
Goals: G9, G2

## What
Patch the vendored GJS OSK: clean disable/enable (no disposed quick-settings toggle, no tap-handler error when an event has no actor); `unlock-dialog` and `gdm` session modes; on those screens it opens when the password field is tapped.

## Done when
- [ ] Headless shell test: enable, lock/unlock 3 times, keyboard present on the lock screen and still opening afterwards, no JS errors from it (screenshots).
- [ ] Greeter test shows the keyboard on the login screen.
- [ ] Patch listed in HANDOFF's vendored-code notes; acceptance.sh checks the session modes.

## Comments
