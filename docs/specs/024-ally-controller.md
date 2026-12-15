# 024: Ally controller: desktop mode and game mode

Status: in-progress
Blocked by: None
Milestone: M14
Goals: G6, G10

## Problem Statement
On the friend's ROG Ally, the built-in controller does nothing outside games:
only touch works on the desktop. Linux sees the controller as a plain Xbox 360
pad (the kernel's `xpad` driver), which games get, but GNOME uses no
controllers, and nothing turns it into a mouse and keyboard. On Windows,
Armoury Crate has a desktop mode for exactly this and switches to the
controller when a game runs. Linux 7.0 has no driver switch for the Ally's
modes either.

## Solution
Two modes, switched automatically:
- **Desktop mode** (no game in front): the controller works the system. Right
  stick moves the pointer (faster the further it is pushed), the d-pad and
  left stick are the arrow keys, A opens what they picked (Enter) or clicks
  after the pointer moved, right trigger clicks, B or left trigger
  right-clicks, X opens the on-screen keyboard, Y is Enter, View is Escape,
  Menu opens the app grid (Super+A), the bumpers switch windows (Alt+Tab).
  Games and other programs don't see these presses. (Changed after the first
  Ally try: the left stick only scrolled, A clicked away from what the d-pad
  picked, and the overview had nothing to pick.)
- **Game mode** (a game window in front): games get the untouched Xbox
  controller, exactly as today.

A game window is Steam, Proton, Wine or umu, or any window that is
fullscreen. A Quick Settings tile ("Controller", with Auto, Desktop and Game)
and the Ally app can force a mode; Auto is the default. Only on a ROG Ally.

## User Stories
1. As an Ally owner on the desktop, I want the right stick to move the
   pointer, so that I can use the system without touching the screen.
2. As an Ally owner, I want the pointer to move slowly with a small push and
   fast with a full push, so that I can hit small buttons and still cross the
   screen quickly.
3. As an Ally owner, I want the left stick to scroll pages and lists, so
   that I can read without dragging.
4. As an Ally owner, I want A (or the right trigger) to click, so that I can
   open what the pointer is on.
5. As an Ally owner, I want B (or the left trigger) to right-click, so that I
   get menus without holding a finger on the screen.
6. As an Ally owner, I want X to open and close the on-screen keyboard, so
   that I can type with the touch keyboard when a field needs text.
7. As an Ally owner, I want Y to be Enter, the d-pad to be the arrow keys and
   View to be Escape, so that I can move through menus, dialogs and forms.
8. As an Ally owner, I want Menu to open the app overview, so that I can
   start apps from the controller.
9. As an Ally owner, I want the bumpers to switch between windows, so that I
   can change apps without the touch screen.
10. As an Ally owner, I want a game started from Steam, Heroic, Lutris or the
    menu to get the normal Xbox controller as soon as its window is in front,
    so that games play as on Windows.
11. As an Ally owner, I want the pointer to stop moving when a game is in
    front, so that the sticks don't move a mouse inside the game.
12. As an Ally owner, I want the controller to go back to desktop mode when I
    switch from the game to another window, so that I can use the desktop
    without changing anything.
13. As an Ally owner, I want Steam's own windows to count as a game, so that
    Steam's controller handling and Beslintu's don't both move the pointer.
14. As an Ally owner, I want a fullscreen video or app to count as a game, so
    that a fullscreen game no tool recognises still gets the controller.
15. As an Ally owner, I want a Quick Settings tile showing the controller's
    mode, so that I can see why the sticks do what they do.
16. As an Ally owner, I want to force Desktop or Game from that tile and go
    back to Auto, so that an odd app that isn't recognised still works.
17. As an Ally owner, I want the same choice in the Ally app, so that all the
    Ally's settings are in one place (spec 021, story 24).
18. As an Ally owner, I want my choice kept after a restart, so that I set it
    once.
19. As an Ally owner, I want the controller to keep working after sleep and
    after it is plugged back in (the Ally's controller can drop off USB), so
    that it never needs a restart.
20. As an Ally owner, I want desktop mode on the login and lock screens too,
    or at least nothing broken there, so that the controller never does
    something odd before I log in.
21. As an Ally owner, I want a stick resting a little off centre not to move
    the pointer, so that it doesn't drift.
22. As a Beslintu user without an Ally, I want none of this running, so that
    my own controllers work exactly as before.
23. As a Beslintu user with an Xbox or other controller plugged into an Ally,
    I want that controller left alone, so that it works as a normal pad.
24. As Beslintu's maintainer, I want this in the handheld package and the
    handheld extension, on Ubuntu's own `python3-evdev`, so that there is no
    outside daemon (as decision 0057 did for power).
25. As Beslintu's maintainer, I want the button map and the switching rules
    tested with a fake controller and fake windows, so that a change can't
    silently break them.

## Implementation Decisions
- **Controller helper:** a small Python program in the handheld package,
  run as a user service in the graphical session, started only on a ROG
  Ally (product name from DMI, as spec 021's service does).
  - It finds the Ally's own pad (the Xbox 360 pad on the Ally's internal USB
    controller, not any other pad) and follows it across unplug and replug,
    sleep and resume.
  - In desktop mode it grabs the pad (so nothing else reads it) and drives a
    virtual mouse and keyboard through uinput. In game mode it releases the
    grab and sends nothing.
  - Access: a udev rule, matching only on an Ally, gives the logged-in user
    (uaccess) the pad's event node and `/dev/uinput`.
- **Button map module:** a pure part of the helper turns controller events
  into pointer moves, scrolls, clicks and key presses: the table in the
  Solution, a dead zone, and a speed curve. It has no device access, so it
  can be tested with recorded events.
- **Mode:** a setting `controller-mode` (`auto` | `desktop` | `game`, default
  `auto`) in a new Beslintu handheld settings schema, read and watched by the
  helper. In `auto`, the helper also needs whether a game window is in
  front.
- **Game window:** the handheld GNOME extension already runs on the Ally; it
  watches the focused window and tells the helper over the session bus
  whether a game is in front. A game window is: Steam (its own windows and
  `steam_app_*`), Proton, Wine and umu programs (`.exe` classes and
  `steam_proton`-style ids), or any fullscreen window. This rule is a pure
  function in the extension's own module, tested with gjs.
- **Tile and app:** the handheld extension adds a "Controller" tile to Quick
  Settings with a menu of Auto, Desktop and Game; the subtitle shows the
  mode now in effect ("Auto · Desktop"). The Ally app gets the same choice on
  its page. Both only write `controller-mode`.
- **Packaging:** `python3-evdev` added to beslintu-handheld's Depends.

## Testing Decisions
Good tests here drive the behaviour from the outside: controller events in,
what the system receives out; windows in, mode out. They don't look at
internals.
- **Seam 1, the helper with a fake device (Python, like `tests/handheld.py`
  and `tests/fans.py`):** feed recorded pad events into the helper's core
  with a fake uinput sink; check each mapping in the table, the dead zone,
  the speed curve, that nothing is sent in game mode, that the grab is taken
  and released on mode changes, and that `controller-mode` and the
  game-in-front flag pick the right mode.
- **Seam 2, the game-window rule (gjs, like `tests/handheld-menu.js`):**
  windows by class, app id and fullscreen state in, game or not out.
- **Seam 3, packaging (`tests/acceptance.sh`):** the service, udev rule,
  schema and Depends are installed and wired, and nothing starts on a
  non-Ally.
- **Seam 4, the tile (headless shell, like the `handheld` scenario):** the
  Controller tile shows, its menu writes `controller-mode`, the subtitle
  follows a fake "game in front".
- **Ally check (last ticket):** the owner, on the Ally: desktop mode by the
  table, a Steam game plays with the controller, switching back and forth,
  the tile, after sleep.

## Out of Scope
- Back paddles (M1 and M2), gyro aiming and per-game remapping: a later
  spec.
- Emulating other controllers (DualSense, Steam Deck) for games.
- The Ally's RGB lighting (M14's lighting spec).
- Controllers other than the Ally's own.

## Further Notes
- Steam's "Desktop configuration" for Xbox controllers stays off, as it is by
  default; Steam windows count as games, so the two never fight.
- Before ticket 01, the owner tries one Steam game on the Ally to confirm
  games already get the controller; if not, that comes first.
- If the user service can't get uinput through uaccess on Ubuntu 26.04, the
  fallback is a small root service with the mode passed through the
  handheld helper's existing polkit route; stop and say so if that happens.
