# 014: Updates on demand

Status: ready-for-agent
Blocked by: None
Milestone: M9
Goals: G1, G2

## Problem Statement
Beslintu updates itself every day, but when someone wants everything up to
date right now (before a trip, after a release, on a PC that was off for a
week), Ubuntu's Software Updater only does part of the job. It updates apt
packages, but it never runs Beslintu's install helper (`vendor-apps`), so
new Beslintu packages (lights and fans), Discord, Parsec, Heroic and Proton
only arrive at the next boot or daily run. It doesn't refresh snaps either.
Two updaters that each do part of the work leave a family member unsure
whether the PC is really up to date.

## Solution
A **Beslintu Updater** app in the app grid replaces Software Updater there.
A small window with one **Update now** button:

1. Asks for the admin password once, like Software Updater.
2. Updates everything the automatic updates cover, in this order:
   - **apt**: every source (Ubuntu, Beslintu, Brave, AnyDesk, Steam,
     CoolerControl), full upgrade.
   - **Beslintu's install helper**: new Beslintu packages, Discord, Parsec,
     Heroic, Proton.
   - **snaps**: refreshed.
3. Shows a progress bar with the current step in plain words ("Downloading
   updates…", "Installing 12 updates…", "Adding new Beslintu apps…",
   "Updating snaps…").
4. Ends with a short result: **Up to date · 12 updates installed**, or
   **Up to date · nothing new**. When a restart is needed (new kernel or
   driver), it also shows a **Restart now** button.
5. When something fails: **Some updates failed**, with a **Details**
   expander holding the full log and a **Try again** button. The steps after
   a failed step still run, so one broken source doesn't hold back the rest.

Software Updater stays installed but is hidden from the app grid. The
automatic daily updates stay exactly as they are. The status card stays
click-free.

## User Stories
1. As a family member, I want one button that updates everything, so that I know the PC is fully up to date when I need it to be.
2. As a family member, I want to see what it's doing and when it's done, so that I don't turn the PC off halfway.
3. As a family member, I want to be told when a restart is needed, with a button for it, so that I don't have to guess.
4. As the owner, I want new Beslintu packages (like lights and fans) to arrive in the same click, so that I can try a release at once.
5. As the owner, I want only one updater in the app grid, so that nobody asks which one to use.
6. As the owner, I want updating to need the admin password, so that nobody at the PC can install things without it.
7. As a family member, I want the updater to wait politely when the automatic updates are already running, so that clicking at the wrong time breaks nothing.

## Implementation Decisions
- **Two parts.**
  - `beslintu-update` (root, in `beslintu-base`, so it also works over SSH):
    runs the steps and prints one machine-readable line per event (step
    started, progress percent, step result, restart needed, log line). It
    exits 0 when every step succeeded.
  - `beslintu-updater` (the window, in `beslintu-look`): Python with GTK 4
    and libadwaita (both already on Ubuntu's desktop). It runs the backend
    through `pkexec` and only draws what the backend reports.
- **Password.** A polkit action for `beslintu-update` with `auth_admin_keep`
  (asks once, remembered for a few minutes, so Try again doesn't ask again).
  Never passwordless.
- **apt step.** `apt-get update`, then `full-upgrade` non-interactively with
  the old config files kept (`--force-confold`), the same as unattended
  updates. If the upgrade would **remove** a package, the backend stops
  before installing and the window lists the packages with **Continue** /
  **Cancel**; Cancel still runs the other steps. Updates kept back by
  phasing stay kept back, as in Software Updater.
- **Already running.** If unattended updates or the helper hold the apt
  lock, the window shows "Waiting for the automatic updates to finish…" and
  waits up to 10 minutes (apt's own lock timeout), then goes on.
- **Install helper step.** Runs `/usr/lib/beslintu/vendor-apps` when
  `beslintu-apps` is installed; skipped silently otherwise.
- **Snaps step.** `snap refresh` when snapd is present; skipped otherwise.
- **Restart needed** = `/run/reboot-required` exists at the end (Ubuntu's own
  marker). **Restart now** uses GNOME's normal restart dialog, so open work
  can still be saved.
- **Count.** "N updates installed" counts the apt packages upgraded or
  installed, plus the apps the helper added, plus the snaps refreshed.
- **Hiding Software Updater.** `update-manager.desktop` is moved aside with
  `dpkg-divert` in `beslintu-look` (the same pattern as the xterm entries),
  and given back when the package is removed. update-notifier keeps
  running, so the "restart required" notice still appears after automatic
  updates.
- **App entry.** Name "Beslintu Updater", Ubuntu's software-update icon,
  keywords "update; upgrade; software updater" so searching for Software
  Updater finds it.

## Testing Decisions
Good tests check what a user sees (steps, result line, buttons, the log)
and what the machine ends up with, not how the backend does it.
- **Backend with fake commands** (`tests/update-now.py`, like
  `tests/fans.py`): fake `apt-get`, `snap` and `vendor-apps` on `PATH`. It
  checks the step order, the event lines, the count, that a failed step
  doesn't stop the later ones, that removals stop for a question, the
  restart marker, the lock wait, and that missing snapd or `beslintu-apps`
  skips the step.
- **Window logic** (pure Python, no display): fed event lines, it gives the
  right progress text, result line and buttons.
- **Container** (`tests/acceptance.sh`, the release test): the real backend
  upgrades a container from the published version to the new one, runs the
  helper, exits 0, and a second run reports "nothing new". Software
  Updater's entry is hidden while `beslintu-look` is installed and comes
  back when it is removed. The polkit action exists and is `auth_admin_keep`.
- **Screenshot** (headless shell, like the Fans menu): the window before,
  during (from a fake backend) and after, including the restart and
  failure states.
- **Live check**: the owner updates the desktop with it after the next
  release and sees the new packages arrive in that same click.

## Out of Scope
- Changing the automatic daily updates or their timing.
- Release upgrades (Ubuntu 26.04 to 28.04): `Prompt=never` stays.
- Choosing single updates, update history, scheduling.
- Firmware updates (fwupd) and Flatpak.
- Clicks on the status card.

## Further Notes
- Software Updater's `.desktop` is `/usr/share/applications/update-manager.desktop`
  (checked on this laptop, 2026-12-11).

## Acceptance criteria
- [ ] "Beslintu Updater" in the app grid; Software Updater hidden, back when `beslintu-look` is removed
- [ ] One password per run (`auth_admin_keep`), never passwordless
- [ ] Update now: apt full upgrade, install helper, snaps, in that order; progress and a plain result line
- [ ] Removals are asked about first; a failed step doesn't stop the rest; Details and Try again
- [ ] Waits for running automatic updates instead of failing
- [ ] Restart now shown only when `/run/reboot-required` exists
- [ ] Tests above pass; DESIGN.md and DECISIONS.md updated
- [ ] Released, and the owner updates the desktop with it

## Comments
