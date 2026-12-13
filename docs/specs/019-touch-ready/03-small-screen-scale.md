# 03: Small built-in screens start at 150%

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-13 21:20
Milestone: M13
Goals: G9, G2

## What
A pure scale rule (built-in panel >= 1920x1080 under 8" -> 1.5, else nothing) and a look-setup step that applies it once per user and screen through Mutter, unless the user has a saved layout for that screen. Login screen too.

## Done when
- [ ] Unit test of the rule: Ally 1.5; 13" 1080p laptop, 4K TV, saved choice: untouched.
- [ ] acceptance.sh checks the step is installed.
- [ ] Applied on the Ally after the update.

## Comments
