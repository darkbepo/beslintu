# 030: Living wallpaper: Off / Normal / Fast tile, and off by itself where it slows the PC down

Status: done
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
nothing noticeable (the owner's Ryzen laptop, the ROG Ally, desktops). The
owner also wants to choose it from the top-right menu: a tile that cycles
Off, Normal and Fast, where Fast moves a little faster and has events more
often (owner, 2026-12-19).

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
- **Wallpaper tile.** A tile in the top-right menu (Quick Settings), next to
  Desktop Items, named "Wallpaper". Each click moves on one step: Off, Normal,
  Fast, then Off again. Its subtitle shows the current step. The choice is
  stored in a GSettings key (`mode`: `off` | `normal` | `fast`, in the
  extension's own schema like Desktop Items) and kept across logins.
  - Normal: as today.
  - Fast: the corona turns and breathes 1.5 times as fast, the stars drift
    1.5 times as fast, and events come twice as often (on average every
    12.5 s instead of 25 s). The frame rate stays the same, so it costs about
    the same as Normal.
  - Off: the still eclipse picture, no timer.
- **The user's choice wins.** As long as the user has never clicked the tile
  (the key has no user value), the cost check decides: a too-heavy PC counts
  as Off, and the tile shows Off with the subtitle "Off (too heavy)" (a
  longer text is cut off in a tile). Once the user picks a step, that step is kept, including Normal or Fast
  on a PC the check would turn off, and the check no longer runs.
- **What the user sees.** On a too-heavy PC, the picture holds still, and the
  tile says why. One line goes to
  the journal (`living-wallpaper: costs N % of a core here, turned off`), so it
  can be explained.

## Decisions

- The decisions are in the pure `motion.js`: `tooHeavy(running, paused,
  seconds)` with its threshold `MAX_COST = 0.15`; `effectiveMode(chosen,
  tooHeavy)` (the user's step, else Off when too heavy, else Normal);
  `nextMode()` for the tile's cycle; and the Fast speed and event factors.
  `mode()` gives `stopped` for Off, like `profile === 'power-saver'`. Tests in
  `tests/living-wallpaper.js`.
- The measurement (CPU time, idle monitor, pausing the timer, retries) stays
  in `extension.js`, kept small.
- 15 %: at 20 frames a second, the measurements were 32 % on the NUC; a
  cost of 15 % of a core is about 7.5 ms of the Shell's time per frame, which
  is where it starts to make windows feel slow on a 2-core chip.

## Acceptance criteria

- [x] `tests/living-wallpaper.js` covers `tooHeavy` (below, at, above the
      threshold; zero or negative time), `effectiveMode`, `nextMode`, Fast's
      speeds and event timing, and `mode()` for Off.
- [x] The tile cycles Off, Normal, Fast, Off; the choice survives a logout;
      on a too-heavy PC with no choice made, it shows "Off (too heavy)", and picking Normal there starts the wallpaper.
- [x] `tests/headless-shell/run wallpaper` still passes.
- [x] On the NUC, with the extension back on: within about 2 minutes of
      idling, the journal line says it is turned off, and gnome-shell's idle
      CPU drops to about the level without the wallpaper.
- [x] On the owner's laptop, the check measures less than 15 % and the
      wallpaper keeps running (journal line with the cost; no stop).
- [x] `docs/DESIGN.md` (living wallpaper) and `docs/DECISIONS.md` updated.

## Open questions

None. (Keeping it on anyway on a too-heavy PC: answered by the tile, owner
2026-12-19.)

## Comments

- 2026-12-20: Built. Unit tests (192) and `tests/headless-shell/run wallpaper`
  pass; the headless test also checks the tile (Normal before a choice, Off
  removes the layer, Fast brings it back). On the owner's laptop (Ryzen 5 7535U,
  3072x1920) the wallpaper measured about 3 % of a core by the same method
  (in use, so rough), well under 15 %. NUC check waits for a re-login there.
- 2026-12-22: NUC check passed. With no choice on the tile and the desktop
  showing, the journal said `living-wallpaper: costs 42 % of a core here,
  turned off`, and gnome-shell then used 1 % of a core. The owner had picked
  Off on the tile before, and the check stayed out of the way, as designed.
  The test copy is in the NUC user's `~/.local/share/gnome-shell/extensions`;
  remove it once the release reaches the NUC.
