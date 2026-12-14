# 03: Controller tile in Quick Settings and in the Ally app

Status: ready-for-agent
Blocked by: 01, 02
Milestone: M14
Goals: G6, G10

## What
A "Controller" tile in Quick Settings with Auto, Desktop and Game; its
subtitle shows the mode in effect ("Auto · Desktop"). The same choice on the
Ally app's page. Both write `controller-mode`.

## Acceptance criteria
- [ ] Headless shell: the tile shows, its menu writes the setting, the
      subtitle follows a fake game in front.
- [ ] Ally app test: the choice reads and writes the setting.
