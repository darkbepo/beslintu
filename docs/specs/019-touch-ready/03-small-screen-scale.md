# 03: Small built-in screens start at 150%

Status: done
Blocked by: None
Milestone: M13
Goals: G9, G2

## What
A pure scale rule (built-in panel >= 1920x1080 under 8" -> 1.5, else nothing) and a look-setup step that applies it once per user and screen through Mutter, unless the user has a saved layout for that screen. Login screen too.

## Done when
- [x] Unit test of the rule: Ally 1.5; 13" 1080p laptop, 4K TV, saved choice: untouched.
- [x] acceptance.sh checks the step is installed.
- [ ] Applied on the Ally after the update (checked in ticket 05).

## Comments

2026-12-13: Built as a boot step writing Mutter's system layout
(`/etc/xdg/monitors.xml`) instead of a look-setup step per user: it covers the
login screen too and a user's own layout wins (decision 0049).
`tests/headless-shell/system-scale` shows Mutter 50 using it (needs
`<layoutmode>logical</layoutmode>`, or it warns) and the user's file winning;
a dry run on the Ally wrote exactly Mutter's name for its panel.
