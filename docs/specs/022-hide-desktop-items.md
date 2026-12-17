# 022: Hide desktop items

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-14 18:38
Milestone: M16
Goals: G3, G2

## Problem Statement
The living wallpaper (spec 020) is hard to enjoy: the desktop icons, the
status card and the SSH card sit on top of it, and the only way to clear them
is to turn off three extensions by hand. The owner wants one switch that
hides them all and brings them back.

## Solution
A small Beslintu GNOME Shell extension in `beslintu-look`, **desktop items**,
with one on/off state, "desktop items shown":
- **Super+Shift+D** switches it (next to Super+D, which clears the windows).
- A **Desktop Items** tile in the top-right menu (Quick Settings), lit while
  the items are shown.
- While hidden, right-clicking the bare desktop opens GNOME's own background
  menu (Ubuntu's icons menu is gone with the icons); it gets a **Show Desktop
  Items** entry, so nobody is stuck with a hidden desktop.
- Hidden means: Ubuntu's desktop icons, the status card and the SSH card fade
  out (about 200 ms) and can't be clicked; clicks reach the desktop below.
  The panel, windows and the wallpaper stay as they are.
- The state is remembered across logout and restart, per user.

## User Stories
- As the owner, I press Super+Shift+D and see only the wallpaper and the
  panel; I press it again and everything is back where it was.
- As the owner without a keyboard (the Ally), I tap Desktop Items in the
  top-right menu to do the same.
- As a family member who hid them by accident, I find them again from the
  top-right menu or by right-clicking the desktop.

## Implementation Decisions
- One setting, `items-hidden` (boolean, default false), and the shortcut
  `toggle-items` (default `['<Super><Shift>d']`) in a new schema
  `org.gnome.shell.extensions.beslintu-desktop`, shipped in `beslintu-look`.
- Icons: Ubuntu's Desktop Icons NG (`ding@rastersoft.com`) is left running;
  its desktop windows' actors are hidden, also any it opens later (a new
  screen, a restart of its helper). Turning DING off was rejected: it is slow
  to come back and would change the user's extension list.
- Cards: the status card and SSH card are left alone in what they show and
  are found by the top style class they already have (`beslintu-status-card`,
  `beslintu-ssh-card`; any later `beslintu-<name>-card` too), so the cards'
  code doesn't change. Desktop items fades them out with opacity and then
  clips them to nothing, so they take no clicks, without touching their own
  `visible` logic (both cards already show and hide themselves by content).
  A card added later while hidden starts hidden.
- Logic (state, which actors count as desktop items) in a plain JS module
  with gjs tests, a thin Shell part, as for the cards and clipboard.
- On by default through the look override's `enabled-extensions`, and for
  existing users once through `look-setup`, like the other cards.

## Testing Decisions
- gjs tests for the logic: which windows count as DING's, which actors count
  as cards, state switching, a card or icon window added while hidden.
- Headless GNOME Shell: with a DING-like desktop window and both cards,
  Super+Shift+D hides them and a click at a card's spot reaches the
  background; again shows them; the Quick Settings tile and the background
  menu entry do the same; the state survives a Shell restart.
- Container test: installed, enabled by default, schema compiled, shortcut
  not clashing with any other binding.
- Manual on this laptop: the wallpaper is fully visible and keeps animating.

## Out of Scope
Hiding the panel; minimizing single cards; an entry in Ubuntu's icons
right-click menu (needs patching Ubuntu's code); hiding items per screen.

## Acceptance
- [x] Super+Shift+D hides and shows the desktop icons, status card and SSH card.
- [x] The Desktop Items tile in the top-right menu does the same and shows the state.
- [ ] While hidden, right-click on the desktop offers Show Desktop Items.
- [ ] Hidden stays hidden after logout and restart.
- [x] Container tests pass on testing and stable.

## Comments
- 2026-12-14, build: the cards are recognised by their existing style
  classes instead of a new actor name, so the status card and SSH card
  needed no change.
