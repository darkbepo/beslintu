# 030: Living wallpaper turns itself off where it slows the PC down

Status: ready-for-agent
Blocked by: None
Milestone: M15
Goals: G3, G2

## Problem

On the owner's Intel NUC (NUC8i3BEH: a 2-core i3-8109U with Iris Plus 655
graphics, driving a 4K screen at 250 %), the desktop felt sluggish. The living
wallpaper (spec 020) redraws the screen 20 times a second whenever no window
is maximized, and on this hardware that is a heavy load. With the wallpaper on,
gnome-shell used 59 % of a core while nobody touched the PC. With the
wallpaper off, it used 27 %, measured over 10 s on 2026-12-19. That load is
taken from the browser and every window. The owner wants the wallpaper to turn
itself off on chips too weak for it, and to keep running where it costs
nothing noticeable (the owner's Ryzen laptop, the ROG Ally, desktops).

## Solution

The wallpaper measures what it costs on this PC and stops itself when that is
too much. It does not use a list of chips, a core count or a screen size,
because what matters is the actual cost: the chip, the screen, the
resolution and the scaling all count together.

- **Cost check.** Once per login, about 60 s after the wallpaper first runs at
  full rate, and while nobody uses the keyboard or mouse (Mutter's idle
  monitor), the extension reads gnome-shell's own CPU time (`/proc/self/stat`,
  utime + stime) for 15 s with the wallpaper running. It then pauses the timer
  for 15 s (the picture holds still, which is hard to notice) and reads it
  again. The wallpaper's cost is the difference, as a share of one core.
  If someone uses the PC, a window covers the desktop, or the wallpaper stops
  for another reason during the check, the check is dropped and tried again
  later (at most 5 times per login).
- **Too much = stopped.** If the cost is above 15 % of one core, the
  wallpaper counts as too heavy for this PC. Every screen gets the mode
  `stopped`, like on the power saver profile, for the rest of the login, and
  the still eclipse picture stays. The NUC measured about 32 %; the laptop
  and the Ally are expected to be well below it, which the build checks.
- **When it is checked again.** A change of screens (one plugged in or
  unplugged, a new resolution or scaling) runs the check again, because the
  cost depends on them. So does the next login (a driver or kernel update may
  change it).
- **What the user sees.** Only that the picture holds still. One line goes to
  the journal (`living-wallpaper: costs N % of a core here, turned off`), so it
  can be explained.

## Decisions

- The decision is in the pure `motion.js` (`tooHeavy(running, paused, seconds)`
  and its threshold `MAX_COST = 0.15`). `mode()` gets a `tooHeavy` input that
  gives `stopped`, like `profile === 'power-saver'`. Tests in
  `tests/living-wallpaper.js`.
- The measurement (CPU time, idle monitor, pausing the timer, retries) stays
  in `extension.js`, kept small.
- 15 %: at 20 frames a second, the measurements were 32 % on the NUC; a
  cost of 15 % of a core is about 7.5 ms of the Shell's time per frame, which
  is where it starts to make windows feel slow on a 2-core chip.

## Acceptance criteria

- [ ] `tests/living-wallpaper.js` covers `tooHeavy` (below, at, above the
      threshold; zero or negative time) and `mode()` with `tooHeavy`.
- [ ] `tests/headless-shell/run wallpaper` still passes.
- [ ] On the NUC, with the extension back on: within about 2 minutes of
      idling, the journal line says it is turned off, and gnome-shell's idle
      CPU drops to about the level without the wallpaper.
- [ ] On the owner's laptop, the check measures less than 15 % and the
      wallpaper keeps running (journal line with the cost; no stop).
- [ ] `docs/DESIGN.md` (living wallpaper) and `docs/DECISIONS.md` updated.

## Open questions

- Should the user be able to keep it on anyway on a PC where it stops? The
  proposal is no for now (in `docs/BACKLOG.md`), because there is no UI for
  the wallpaper's settings yet.

## Comments
