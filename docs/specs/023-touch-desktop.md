# 023: Desktop icons by touch: tap opens, hold opens the menu

Status: ready-for-agent
Blocked by: None
Milestone: M13
Goals: G9, G2

## Problem Statement
On the ROG Ally, Ubuntu's desktop icons (DING, `ding@rastersoft.com`, from
`gnome-shell-ubuntu-extensions`) are awkward by touch:
- Opening needs a double tap: DING follows Files' `click-policy`, which is
  `double`.
- Holding a finger on an icon or the desktop does nothing. DING is a GTK 3
  program that opens its menus on mouse button 3 only, so by touch there is
  no way to rename, delete, open with another app or make a new folder. (The
  desktop Trash, decision 0062, now takes drags, but that is all.)

## Solution
On a PC with a touchscreen:
- A single tap opens a desktop icon, and Files opens things with one click
  too (the same setting).
- Holding a finger still on a desktop icon opens its menu; holding on the
  empty desktop opens the desktop menu. Holding and moving still drags.
PCs without a touchscreen stay on double-click. The mouse works as today
everywhere.

## User Stories
1. As the Ally's owner, I tap a desktop icon once and it opens.
2. As the Ally's owner, I hold a desktop icon and get its menu, so I can
   rename it, delete it or open it with another app without a mouse.
3. As the Ally's owner, I hold the empty desktop and get the desktop menu
   (new folder, paste, desktop settings).
4. As the Ally's owner, holding an icon and moving my finger still drags it
   (onto the Trash, into a folder).
5. As someone on a desktop PC with a mouse, nothing changes: double-click
   opens, right-click opens menus.
6. As a user who prefers double-click on a touch PC, I change it in Files'
   preferences and it stays my choice.
7. As anyone, an Ubuntu update of the desktop icons never breaks the desktop:
   at worst, hold-for-menu is missing until Beslintu catches up.

## Implementation Decisions
- **Single tap:** look-setup (marker `look-setup-16`), once per user, sets
  `org.gnome.nautilus.preferences click-policy` to `single` when the PC has
  a touchscreen (a udev input device with `ID_INPUT_TOUCHSCREEN=1`). Never
  set again, so a user's later choice stays. Files and DING both follow it.
- **Hold for the menu:** a small patch to DING's `desktopIconItem.js` and
  `desktopGrid.js` adds a GTK 3 `Gtk.GestureLongPress` (touch only) to the
  icon and desktop event boxes. On `pressed` it opens the same menu as
  button 3, from the gesture's last event, so the menu appears under the
  finger. A press that moves past GTK's threshold is not a long press, so
  dragging keeps working.
- **How the patch is applied:** `/usr/lib/beslintu/ding-touch` with the
  patch beside it. It runs from a dpkg trigger in beslintu-look on DING's
  folder (so after each Ubuntu update of it) and from beslintu-look's
  postinst. It applies the patch only if `patch --dry-run` succeeds. It keeps
  Ubuntu's files as `*.beslintu-orig`, marks the patched files with a
  comment, and does nothing if they are already patched. If the patch
  doesn't fit a new DING, it leaves Ubuntu's files untouched and logs that to
  the journal. `ding-touch --remove` puts Ubuntu's files back (beslintu-look
  prerm). DING restarts by itself when its files change; if not, the next
  login picks them up.
- **Design record:** DESIGN.md (look) and DECISIONS.md: "Beslintu patches
  Ubuntu's desktop icons for touch, only when the patch fits".

## Testing Decisions
- `tests/ding-touch.sh`, against a fake DING folder made from this PC's real
  DING files:
  - the patch applies, and the patched files pass `gjs --check`/syntax
    parse;
  - running it twice changes nothing;
  - a changed DING file (an Ubuntu update) that the patch doesn't fit: left
    untouched, exit 0, a message;
  - `--remove` restores Ubuntu's files byte for byte.
- look-setup with fake `udevadm` and `gsettings` (the existing pattern):
  touchscreen present → `single`, once; no touchscreen → untouched; a
  user's later `double` is never changed back.
- Container (`tests/acceptance.sh`): the trigger is declared; the patch
  applies to the real `gnome-shell-ubuntu-extensions` if it is installable
  there, else to the copy in the test; purge leaves no `*.beslintu-orig`.
- On the Ally (ticket 03): tap opens, hold on an icon and on the desktop
  opens the menus, hold-and-move drags onto the Trash, after a release and a
  log out and in.

## Out of Scope
- Long-press menus in other GTK 3 apps (GTK 4 apps such as Files already
  have them).
- A Beslintu replacement for DING.

## Further Notes
- The desktop Trash with Beslintu's bin (decision 0062) shipped before this
  spec and is part of the same Ally check.

## Comments
