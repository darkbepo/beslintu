# 018: Clipboard history on Super+V

Status: done
Blocked by: None
Milestone: M12
Goals: G6, G2

## Problem Statement
Windows keeps what you copied on Win+V; on Beslintu only the last copy exists,
and Super+V opens notifications.

## Solution
A Beslintu GNOME Shell extension, `clipboard@beslintu.github.io`:
- Super+V opens a small list of the last 25 copied texts and pictures, newest
  first, with a preview line or thumbnail. Click or Enter pastes it back on the
  clipboard (and into the window when it can); Delete removes one; "Clear all".
- Kept in memory only: nothing on disk, gone at log out.
- Skips copies a password manager marks as secret
  (`x-kde-passwordManagerHint` = secret) and copies over 10 MB.
- Notifications stay on Super+M (Super+V is taken from them).
- On for everyone; a user who turns it off keeps it off. Danish texts.

## Implementation Decisions
- Our own code (no outside extension): the password-manager rule needs to be
  certain, and it follows the status card's pattern (logic in plain JS with gjs
  tests, a thin Shell part).
- Turned on for existing users once through `look-setup`, like the other cards.

## Out of Scope
Pinned items, sync between PCs, search.

## Testing Decisions
- gjs tests for the list logic: limit, order, duplicates move to the top,
  secrets and big items skipped, delete, clear.
- Headless GNOME Shell: copy three things, Super+V shows them, choosing one
  puts it on the clipboard, a secret copy never appears.
- Container test: installed, on by default, Super+V no longer on notifications.

## Acceptance
- [x] Super+V shows the last copies and pastes the one chosen.
- [x] Password-manager copies never show; nothing is written to disk.
- [x] Notifications open on Super+M.
- [x] Container tests pass on testing and stable.

## Comments
- 2026-12-13: Approved by the owner.
- 2026-12-13: Done in 2026.12.13.2 (testing and stable). 35 gjs tests, and `tests/headless-shell/run clipboard` (English and Danish) presses Super+V in a real Shell, pastes into a GTK window and checks a password-manager copy is skipped.
