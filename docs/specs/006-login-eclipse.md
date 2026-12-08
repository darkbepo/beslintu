# 006: Login eclipse follows the avatar

Status: ready-for-agent
Blocked by: None
Milestone: M3
Goals: G3, G2

## Problem Statement

The owner wants the login screen's avatar to sit exactly inside the
eclipse. Ticket 004/06 tried this with a fixed background image, with the
sun moved to where the avatar usually is. The owner found it awful: the
avatar sits off-centre on most screens, the black disc grows with the
screen so there is too much black around the avatar, and the name sits on
the bright glow. A fixed picture can't do better, because GNOME places
the avatar in pixels while the background scales with the screen.

## Solution

The sun comes out of the background and is drawn by a small login screen
extension, exactly behind whichever avatar is showing:

- **Password prompt:** the eclipse is centred on the 160 px avatar, with a
  thin black ring (10 px) between the picture and the glowing edge. It
  looks the same on every screen size and scaling.
- **User list:** the eclipse sits behind the small (64 px) avatar in the
  list button, at the same ring width. When a user is clicked it glides
  and grows to the prompt avatar (about 0.4 s), and back again on Cancel.
- **Name:** gets a soft dark shadow so it reads on the glow.
- **Background:** the same sky and hills as the lock screen, without the
  sun. The wallpaper and lock screen don't change.

Proven in a throwaway prototype on 2026-12-08 (headless greeter, real
user list): the eclipse lands on the avatar at 768, 1080 and 1440 px tall.

## User Stories

1. As a family member, I want my picture on the login screen to sit in the
   middle of the eclipse on any screen, so the login screen looks made for it.
2. As a family member, I want the eclipse to move with my picture when I
   click my name, so the screen feels like one thing, not two layers.
3. As a family member, I want my name readable on top of the glow.
4. As the owner, I want a broken or missing extension to fall back to
   today's login screen (eclipse image, sun in the picture), so a GNOME
   update can never leave a broken-looking or unusable login screen (G2).
5. As the owner, I want removing `beslintu-look` to restore Ubuntu's login
   screen, as today.

## Implementation Decisions

- **Two images from the lock image**, made by a script
  (`scripts/make-login-eclipse`) and committed, like the logos:
  - `beslintu-eclipse-sky.jpg`: the lock image with the sun and its glow
    removed. The sky under the glow is filled smoothly from around it, and
    stars are copied in from elsewhere in the sky. The hills stay untouched.
  - `eclipse.png` (in the extension): the sun and glow on a transparent
    background, with the disc solid black, plus the disc's centre and radius
    in the file.
  The script uses numpy and scipy (python3-numpy, python3-scipy), only on
  the PC that makes the images. The packages don't depend on them. Logged
  as a decision.
- **Extension** `login-eclipse@beslintu.github.io` in `beslintu-look`, a
  system extension with `"session-modes": ["gdm"]`. It is switched on for
  the greeter only, through the existing GDM drop-in
  (`[org/gnome/shell] enabled-extensions`).
  - It adds one layer at the bottom of the login dialog's group (below the
    user list and prompt). That layer shows the sun-free sky (cover) and the
    eclipse sprite.
  - The GDM drop-in keeps the current lock image (with the sun) as the
    background. The extension paints the sky over it, so if the extension
    doesn't load, the login screen looks as it did before 004/06.
  - Placement: on each frame where the avatar moved, the sprite's disc
    centre goes to the visible avatar's centre. The disc radius is the avatar
    radius plus 10 px; the "visible avatar" is the prompt's avatar when the
    prompt shows, otherwise the first user in the list. When the avatar
    changes, the sprite eases to its new place and size over 400 ms.
  - It reads GNOME Shell 50's login dialog internals (the dialog in the
    screen shield, its user list and prompt). If those aren't found
    (a future GNOME), it removes its layer and does nothing.
  - The stylesheet adds a text shadow to the user name in the list and
    prompt.
- **004/06 is replaced:** its login image and `make-login-background` go
  away, and decision 0023 is marked as replaced by this spec's decision.
  The greeter test from 004/06 stays and is extended.
- **Not in scope:** the lock screen (the unlock dialog in a logged-in
  session) keeps its image. Moving the eclipse there too can go to the
  backlog if wanted.

## Testing Decisions

- **Headless greeter test** (`tests/headless-shell/greeter`, extended): it
  runs the real extension from `packages/look`, switched on the way the GDM
  drop-in does it. At 1366x768, 1920x1080, 1920x1200 and 2560x1440, for
  both the list and the prompt, it checks that:
  - the sprite's disc centre is within 1 px of the avatar's centre;
  - the disc radius is the avatar radius + 10 px;
  - halfway through the glide, the sprite is between its start and end.
  It saves screenshots of each, and a fallback run with the extension off
  shows the lock image.
- **Image check:** the script prints the disc centre and radius it
  measured. A test checks that the sprite's centre pixel is black and its
  corners transparent, and that the sky image has no pixel brighter than
  the sky around it where the sun was.
- **Container test** (`tests/acceptance.sh`): the extension's files and
  metadata (GNOME 50, `gdm` session mode); the GDM drop-in compiles and
  enables it with the lock image as background; purging `beslintu-look`
  removes it.
- **Owner check:** after the release, log out on the dev disk: the eclipse
  is centred behind the picture and glides when the name is clicked.

## Out of Scope

- Lock screen eclipse.
- Changing the avatar size or the login dialog's layout.

## Comments
