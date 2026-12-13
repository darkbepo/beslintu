# 019: Touch-ready: no keyboard needed

Status: ready-for-agent
Blocked by: None
Milestone: M13
Goals: G9, G6, G4, G2

## Problem Statement
A friend's ROG Ally (7" 1920×1080 touchscreen, no keyboard) runs Beslintu
stable. Touch itself works (the panel is found and driven correctly), but the
machine can't be used without a physical keyboard:
- Tapping a text field doesn't bring up a keyboard: not in setup, not in Brave.
  The floating keyboard (GJS OSK, decision 0020) only opens by itself when the
  app reports a focused text field through the input method, and Brave and the
  installer don't.
- After the Ally slept, the keyboard couldn't be brought back. Its log shows
  the keyboard extension failing as the screen locks for sleep (disposed
  quick-settings toggle, line 597; "descendant may not be null" in its tap
  handler, line 753), and it has no lock-screen mode, so it isn't there to type
  the password.
- Everything is tiny: the 7" 1080p screen runs at 100%. GNOME offers 150% but
  only picks a larger scale by itself on far denser screens.

## Solution
On any Beslintu PC with a touchscreen, everything can be done by touch:
- Tapping a text field opens the on-screen keyboard: in the installer, in
  first-login setup, on the lock and login screens, in Brave and in GNOME
  apps. Tapping outside, or the keyboard's close key, closes it. With a mouse
  or keyboard in use it stays closed, as today.
- After sleep, lock and unlock (any number of times) the keyboard still works,
  and the lock screen has it for the password.
- Small built-in screens start at a scale that suits them: 150% for a 1080p
  screen under about 8"; others as GNOME chooses. Once, per user and screen;
  a scale the user picks in Settings is kept.
- The installer ISO's live session gets the same keyboard and scale, so the
  install itself needs no keyboard.

PCs without a touchscreen see no change.

## User Stories
1. As a handheld owner, I want a keyboard to appear when I tap a text field, so that I can type without plugging one in.
2. As a handheld owner, I want the keyboard to appear in Brave's address bar and web forms, so that I can search and log in.
3. As a handheld owner, I want the keyboard in GNOME apps (Files, Settings, Text Editor), so that I can rename files and join Wi-Fi.
4. As a new owner, I want the keyboard in the installer, so that I can type my name, password and Wi-Fi password during setup.
5. As a new owner, I want the keyboard in first-login setup, so that I can finish it by touch.
6. As a handheld owner, I want the keyboard on the lock screen, so that I can unlock after sleep.
7. As a handheld owner, I want the keyboard on the login screen, so that I can log in after a restart.
8. As a handheld owner, I want the keyboard to keep working after any number of sleeps, so that I never need to restart to get it back.
9. As a handheld owner, I want the keyboard to close when I tap outside it or its close key, so that it doesn't cover the app.
10. As a handheld owner, I want the keyboard to stay out of the way of the text I'm typing into, so that I can see what I type.
11. As a handheld owner, I want to still open and drag the keyboard by hand as today, so that I can type where an app doesn't report a field.
12. As a laptop owner with a touchscreen, I want the keyboard to stay closed while I use the physical keyboard or touchpad, so that it doesn't pop up needlessly.
13. As a desktop owner without a touchscreen, I want nothing to change, so that my machine behaves as before.
14. As a handheld owner, I want text and buttons at a readable size from the first boot, so that I don't need to find a scale setting with tiny text.
15. As a handheld owner, I want the installer at that readable size too, so that setup is comfortable.
16. As an owner who picked their own scale, I want an update never to change it, so that my choice sticks.
17. As an owner who plugs the handheld into a TV, I want the TV at its own normal scale, so that only the small built-in screen is enlarged.
18. As the Beslintu owner, I want this to work on any touch PC, not just the Ally, so that the next tablet or handheld is covered too.
19. As the Beslintu owner, I want it to reach the Ally as a normal update, so that I don't change the machine by hand.
20. As the Beslintu owner, I want automatic tests for the lock/unlock cycle and the scale choice, so that a later update can't silently break them.

## Implementation Decisions
- **One keyboard everywhere: GJS OSK, fixed.** Keep the vendored GJS OSK
  (decision 0020) and patch it, listed in HANDOFF's vendored-code notes like
  the grip patch:
  - a clean disable/enable across lock and unlock (no disposed toggle, no
    tap-handler errors when the event has no actor);
  - `unlock-dialog` (and `gdm` for the login screen) session modes, so it is
    there for passwords; on those screens it opens on any tap on the password
    field.
  - Report the fixes upstream; drop our patch when a release has them.
- **Open on tap where the app doesn't report focus.** Brave gets its Wayland
  text-input support turned on (the Chromium Wayland IME flags, set as a
  Beslintu default the user can override), so it reports focused fields like
  GTK apps do. The ticket checks which flag set works with Brave's current
  version and where Brave reads it from; if it can't be made to report focus,
  stop and tell the owner before going further.
- **Installer and first-login setup.** The live session in the installer ISO
  (`scripts/build-iso`) carries the keyboard extension, turned on in its live
  defaults, so the installer can be typed into; first-login setup
  (gnome-initial-setup) is covered by the same user-session keyboard. If the
  installer's toolkit doesn't report focus either, the keyboard opens when the
  installer starts and can be closed.
- **Scale for small screens.** A small step in the existing `look-setup` login
  script, once per user and per built-in screen (keyed by the screen's EDID
  identity): read the panel's size and resolution; when it is a built-in panel
  of 1920×1080 or more under 8" diagonal, set it to 1.5 through Mutter's
  display configuration (persistent), unless the user already has a saved
  layout for that screen. The rule is a pure function (size, resolution, kind
  → scale or nothing) so it can be tested apart from Mutter. The login screen
  and the installer get the same rule (login screen through the greeter's own
  monitor config; live session through its live defaults).
- Lives in `beslintu-look` (everyone gets it; it does nothing without a
  touchscreen or small panel). No new package, no new dependency.

## Testing Decisions
Test external behaviour only.
- **Keyboard across lock and unlock:** extend the headless GNOME Shell tests
  (`tests/headless-shell/run` and `greeter`, which already run a custom
  session mode): enable the keyboard, switch to `unlock-dialog` and back
  several times, and check it is present on the lock screen, opens on the
  password field, still opens afterwards in the user session, and the journal
  has no JS errors from it. Screenshots as proof.
- **Scale rule:** a unit test of the pure rule (like `tests/status-card.js` and
  `tests/tv-colour.js`): Ally panel → 1.5; 13" 1080p laptop → nothing; 4K TV →
  nothing; a saved user choice → untouched.
- **Packaging:** `tests/acceptance.sh` checks the patched extension's session
  modes, the Brave default and the look-setup step are installed.
- **ISO:** `tests/iso-check` checks the live session carries the keyboard and
  its defaults.
- **Real device (the Ally, over `ssh ally`):** after the update: 150% scale
  after one log out and in; the friend taps a field in Brave, Files and
  Settings, sleeps the Ally three times, unlocks by touch each time. Logs
  checked over SSH for keyboard errors.

## Out of Scope
- Armoury Crate features (M14), Ally firmware and controller drivers.
- Handwriting, swipe typing, other keyboard layouts than today's.
- Steam's own keyboard (Steam Big Picture brings its own).
- Auto-rotation (the Ally's screen is always landscape; the sensor works).

## Further Notes
- The Ally (`ssh ally`, augustr) is on stable; it gets this after promote.
  Tests on it need the friend's hands only for the taps.
- Seen on the Ally 2026-12-13: GNOME Shell 50.1, Mutter offers
  1.0/1.25/1.33/1.5/1.67/2.0 for the panel; `enable-tap-gesture` = 1 (only on
  touch); `screen-keyboard-enabled` = false.

## Comments
