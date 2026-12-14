# 021: Ally performance, fans and its two buttons

Status: ready-for-agent
Blocked by: None
Milestone: M14
Goals: G10, G2, G8, G1

## Problem Statement
A friend's ROG Ally Z1 Extreme runs Beslintu stable. On Windows, Armoury Crate
sets how much power the chip may use, how the fan runs and what the Ally's two
extra buttons do. On Beslintu:
- GNOME's Power Mode (Power Saver, Balanced, Performance) switches the
  firmware's profiles, but nobody has checked that these match Armoury Crate's
  Silent, Performance and Turbo, and there is no Manual mode: no way to pick a
  wattage, a fan curve, separate limits on battery and plugged in, the memory
  given to the GPU or CPU boost.
- The Armoury Crate button (right of the screen) and the Command Center button
  (left of the screen) do nothing.
- There is no place to find any of this: no app, nothing in Quick Settings.

The kernel already drives the hardware: `asus-armoury` (in Linux since 6.19,
loaded on the Ally) exposes the power limits, GPU memory and boost, and
`asus-nb-wmi` the fan curve.

## Solution
On a ROG Ally, out of the box:
- GNOME's Power Mode menu keeps its three modes and gains **Manual** and
  **Settings…**. Manual runs the firmware's performance profile with the
  user's own power limit and fan curve on top; picking one of GNOME's modes
  leaves it. While Manual is on, the panel shows it.
- **Ally Control Center**, a GNOME-style app (in Show Apps, only on handhelds),
  has a Performance page: Manual's power limit (separately on battery and
  plugged in), its fan curve, CPU boost, and the memory given to the GPU
  (applied at the next restart, with a Restart button). Later M14 specs add
  pages to the same app.
- The **Armoury Crate button** opens Ally Control Center (pressed while it is
  in front, it closes it). The **Command Center button** opens Quick Settings.
  Both can be rebound in GNOME Settings → Keyboard.
- Settings stay: after a restart, after sleep and when the charger is plugged
  in or pulled, the right limits are back within seconds.
- It can't hurt the Ally: limits stay inside what the driver allows, the fan
  is at full speed by 85 °C, and if anything fails the firmware's own fan
  curve takes over.

## User Stories
1. As the Ally's owner, I want GNOME's Power Saver, Balanced and Performance to give the same watts as Armoury Crate's Silent, Performance and Turbo, so that the modes I know from Windows still mean the same.
2. As the Ally's owner, I want a Manual mode in the Power Mode menu, so that I can pick my own power limit without leaving the game for long.
3. As the Ally's owner, I want to set Manual's power limit in watts with a slider, so that I can trade battery life for frame rate per game.
4. As the Ally's owner, I want separate limits on battery and plugged in, so that I get full power at the desk and longer play on the couch, as in Armoury Crate.
5. As the Ally's owner, I want the slider to stop at the limits the Ally supports, so that I can't set something the hardware rejects or overheats on.
6. As the Ally's owner, I want to draw my own fan curve with a few points, so that the Ally is quiet when it can be and cool when it must be.
7. As the Ally's owner, I want the fan at full speed by 85 °C whatever curve I draw, so that a bad curve can't cook the chip.
8. As the Ally's owner, I want the firmware's own fan curve back when I leave Manual, so that the normal modes behave as the firmware intends.
9. As the Ally's owner, I want to switch CPU boost off, so that I can save power in light games.
10. As the Ally's owner, I want to choose how much memory the GPU gets, so that games that need more video memory run better, as in Armoury Crate.
11. As the Ally's owner, I want to be told the GPU memory change happens after a restart, and get a Restart button, so that I'm not left wondering whether it worked.
12. As the Ally's owner, I want the panel to show when Manual is on, so that I know my own limits are in effect.
13. As the Ally's owner, I want my Manual settings to survive a restart, sleep and plugging the charger in or out, so that I set them once.
14. As the Ally's owner, I want the Armoury Crate button to open Ally Control Center, so that the button does what it did on Windows.
15. As the Ally's owner, I want the Armoury Crate button to close Ally Control Center when it is in front, so that one button takes me there and back.
16. As the Ally's owner, I want the Command Center button to open Quick Settings, so that volume, brightness, power mode and the keyboard are one press away.
17. As the Ally's owner, I want to rebind both buttons in GNOME Settings, so that I can make them do what I prefer.
18. As the Ally's owner, I want the buttons to do nothing on the lock and login screens, so that nothing opens behind the password prompt.
19. As the Ally's owner, I want the buttons to work over a full-screen game, so that I can change the power limit mid-game, as on Windows.
20. As the Ally's owner, I want Ally Control Center in Show Apps, so that I can find it without knowing the button.
21. As a user of another Beslintu PC, I want none of this on my machine, so that my menus and apps aren't cluttered with handheld controls.
22. As the Ally's owner, I want all this to arrive as a normal update, so that I don't install anything (G1).
23. As the Ally's owner, I want an update to never leave the Ally unable to boot or stuck at a wrong power limit (G2), so that I can trust updates.
24. As Beslintu's maintainer, I want the later M14 areas (controller, lighting and battery, quick menu and updates) to be pages of the same app and parts of the same package, so that there is one place for the Ally.

## Implementation Decisions
- **Approach (decision to log):** Beslintu's own small tools on the kernel's
  `asus-armoury` and `asus-nb-wmi` interfaces, not Handheld Daemon or
  asusctl. Decided for this spec only; the controller spec may still adopt
  Handheld Daemon.
- **Package `beslintu-handheld`:** installed by the `vendor-apps` helper once,
  only when the firmware's product name says ROG Ally (as `beslintu-hardware`
  installs only on desktops); removable, and removing it puts the firmware's
  fan curve back and leaves GNOME's modes as they were.
- **`handheld` helper (root):** one command with subcommands: report status
  (mode, limits, the driver's minimum and maximum, fan curve, boost, GPU
  memory sizes and the pending one), `manual on|off`, set the power limit for
  battery or plugged in, set the fan curve, set boost, set GPU memory, and
  `reapply`. It reads and writes the driver's attributes only through a root
  directory that tests can replace (the same seam as display-scale). It keeps
  its state root-only under `/var/lib/beslintu/handheld` and writes a status
  file under `/run` for the menu and the app. Polkit lets the active local
  user run it without a password, as for `fans`.
- **Manual:** sets the firmware profile to performance through GNOME's power
  profiles daemon, then writes the power limits (all three of the driver's
  CPU limits, from the one wattage the user picks: the driver's own ratios
  between them, or equal if it gives none) and the fan curve. Values are
  clamped to the driver's reported minimum and maximum. The fan curve's
  points are raised where needed so it reaches 100 % by 85 °C. If writing the
  curve fails, the firmware's curve is switched back on. Leaving Manual
  (choosing any of GNOME's modes) switches the firmware's fan curve back on
  and lets the firmware's profile set the limits.
- **Reapply:** a boot unit, a udev rule on the charger's online state and a
  sleep hook run `handheld reapply`, which does nothing unless Manual is on.
- **Quick Settings:** a Beslintu extension adds Manual and Settings… to
  GNOME's own Power Mode menu (no second toggle), marks Manual as chosen while
  it is on, and changes the panel's power-mode icon to a gauge. Settings…
  opens Ally Control Center. The extension is enabled only where the package
  is installed.
- **Ally Control Center:** a GTK4/libadwaita app in GJS, one window with a
  sidebar of pages; this spec builds the Performance page. It reads the status
  file and calls the helper; no settings of its own. Its launcher shows only
  where the package is installed.
- **Buttons:** what the two buttons send under Linux 7.0 is found on the Ally
  first. If they send unclear codes, a hwdb file maps them to two otherwise
  unused keys. A gschema override (as for the Windows shortcuts) binds those
  keys for every user: one runs Ally Control Center's toggle (open, or close
  when in front), the other opens Quick Settings. Custom keybindings don't
  fire on the lock and login screens.
- **Facts to find on the Ally before building the parts that need them:** the
  watts of the three firmware profiles on battery and plugged in, the driver's
  power-limit range, the GPU memory sizes it offers, the button codes, and
  whether limits or the fan curve reset after sleep.

## Testing Decisions
- Good tests check what the user gets (limits written, curve safe, menu items,
  what a button opens), not how the code is laid out.
- **Helper:** tests run it against a fake copy of the driver's attributes (a
  temporary root directory), as `tests/display-scale.py` does: clamping,
  battery vs plugged-in limits, the 85 °C cap, falling back to the firmware
  curve when a write fails, `reapply` doing nothing outside Manual, status
  output.
- **Menu and buttons:** headless Shell scenarios (`tests/headless-shell/run`,
  prior art: the `fans` scenario) check that Manual and Settings… are in
  GNOME's Power Mode menu, that choosing them calls the helper, that the panel
  icon changes, and that the two button keys open the app and Quick Settings.
- **App:** a headless scenario opens Ally Control Center and checks the
  Performance page shows the fake status and calls the helper on change.
- **Package:** the container acceptance test checks files, the polkit rule,
  the units, that nothing is installed or enabled on a non-Ally, and that
  removal puts the firmware curve back.
- **On the Ally (last ticket):** watts drawn and fan speed in each mode,
  battery vs plugged in, after sleep, and both buttons pressed for real.

## Out of Scope
- Remapping buttons, the back paddles, gyro and button combos (M14 spec 2).
- Lighting, battery charge limit (M14 spec 3).
- The quick menu overlay, FPS limiter, performance overlay, firmware updates
  (M14 spec 4).
- Other handhelds (Legion Go, Steam Deck): the package name leaves room.
- Per-game profiles.

## Further Notes
- Armoury Crate's Windows numbers (Silent ~10 W, Performance 15 W, Turbo 25 W
  on battery and 30 W plugged in) are what the first user story compares
  against.
- The tickets that need no hardware (helper on a fake driver, menu, app,
  package) can be built before the Ally is reachable; the facts above decide
  only values and the button codes.

## Comments
