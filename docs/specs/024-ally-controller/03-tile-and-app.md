# 03: Controller tile in Quick Settings and in the Ally app

Status: done
Blocked by: None
Milestone: M14
Goals: G6, G10

## What
A "Controller" tile in Quick Settings with Auto, Desktop and Game; its
subtitle shows the mode in effect ("Auto · Desktop"). The same choice on the
Ally app's page. Both write `controller-mode`.

## Acceptance criteria
- [x] Headless shell: the tile shows, its menu writes the setting, the
      subtitle follows a fake game in front.
- [x] Ally app test: the choice reads and writes the setting.

## Comments
- 2026-12-15: the tile is lit while the controller works the desktop; a tap flips it (off forces Game; on goes back to Automatic, or forces Desktop with a game in front). The headless controller scenario taps it and picks Automatic from its menu. The app's page: its model (modes, order, table) is tested with gjs, and the ally-app scenario still opens the window; the page itself is seen in the Ally check.
