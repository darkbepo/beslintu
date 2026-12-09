# 01: Welcome pages and logo, quiet Software Updater, Beslintu SSH message

Status: done
Blocked by: None
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/008-last-ubuntu-rows.md`

## What to build
The three parts of the spec's Solution in beslintu-base, with the container
test checks and the GTK icon check from the spec's test seams.

## Acceptance criteria
- [x] vendor.conf skips the Pro and Insights pages; Beslintu's logo under both mascot icon names, picked by GTK
- [x] update-notifier never auto-launches Software Updater for normal updates; release-upgrades says Prompt=never
- [x] SSH message: Beslintu line with version and channel, no Ubuntu links or Pro advert
- [x] Upgrade adds the diversions; remove and purge give Ubuntu's files back
- [x] DESIGN.md, DECISIONS.md and BRANDING.md updated

## Comments
- 2026-12-09 (Claude Code): Checked in a 26.04 container with only
  beslintu-base: diversions, the upgrader and Pro client installed later,
  a base-files reinstall, and purge giving Ubuntu's files back. The full
  release test runs in ticket 02. The GTK check is `tests/welcome-logo`
  (needs gnome-initial-setup, so it runs on a desktop, not the container);
  it passes on the dev disk against the program's own built-in icons.
