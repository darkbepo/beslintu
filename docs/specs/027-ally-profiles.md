# 027: Ally profiles: saved Manual settings

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-17 22:05
Milestone: M14
Goals: G10, G8

## Problem Statement
Manual (spec 021) holds one set of settings: the power limit on battery and
plugged in, the fan curve and CPU boost. The Ally's owner wants to try
settings out, and to keep a few for different uses ("Quiet couch", "Max FPS")
without setting every value again each time, as Armoury Crate's custom modes
allow on Windows.

## Solution
Named profiles of Manual's settings. Ally Control Center makes, renames,
changes and deletes them; the top-right Power Mode menu and the app switch
between them. Choosing a profile switches Manual on with its settings.

## User Stories
1. As the Ally's owner, I save the current Manual settings as a profile with a
   name I type, in Ally Control Center's Performance page.
2. As the owner, I pick a profile in the app; its limits, fan curve and boost
   apply at once and Manual is on.
3. As the owner, I pick a profile from the Power Mode menu, under Manual, the
   same way, without opening the app.
4. As the owner, changing a value while a profile is chosen changes that
   profile (no separate Save step); the app shows which profile is on.
5. As the owner, I rename or delete a profile. Deleting the one that is on
   leaves Manual on with the same values, under no profile name.
6. As the owner, profiles survive restarts and sleep, and the chosen one is
   put back at boot, as Manual is now.
7. As the owner, a new Ally starts with no profiles: Manual works as before
   until I save one.

## Implementation Decisions
- The helper (`handheld`) keeps profiles in its `state.json`:
  `profiles: {name: {limit: {battery, plugged}, fan_curve, boost}}` and
  `profile: <name> | null`. New commands: `profile save NAME`,
  `profile use NAME`, `profile rename OLD NEW`, `profile delete NAME`.
  `status.json` lists the names and the chosen one. Values are checked as
  `limit`, `fan-curve` and `boost` check them now.
- `limit`, `fan-curve` and `boost` write into the chosen profile too.
- Names: 1-32 characters, no control characters; at most 10 profiles.
- The handheld GNOME extension lists the profiles under Manual in the Power
  Mode menu (a checked item for the chosen one) and runs `profile use`
  through pkexec, as it runs `manual` now.
- Ally Control Center: a "Profile" row at the top of the Performance page with
  a drop-down of the profiles, a "Save as new…" item, and rename and delete in
  a menu button.

## Testing Decisions
- tests/handheld.py: save, use, rename and delete; values follow `limit`,
  `fan-curve` and `boost` into the chosen profile; bad names and an 11th
  profile are refused; `reapply` applies the chosen profile.
- tests/ally-control-center.js (model): the profile list and the chosen one
  from `status.json`.
- Headless `handheld` and `ally-app` scenarios: the menu lists the profiles;
  the app's Profile row shows and switches them.
- On the Ally (owner): make two profiles, switch from the menu and the app,
  check the limits with `handheld status`, restart, check again.

## Out of Scope
- A profile per game, switched in when the game starts (a later spec).
- GPU memory (needs a restart) and controller settings in profiles.

## Further Notes
- Fan curve picking fixed separately (2026-12-17): a touch anywhere on the
  graph takes that temperature's point and the page no longer scrolls.

## Comments
