# 01: Welcome pages and logo, quiet Software Updater, Beslintu SSH message

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-09 01:41
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/008-last-ubuntu-rows.md`

## What to build
The three parts of the spec's Solution in beslintu-base, with the container
test checks and the GTK icon check from the spec's test seams.

## Acceptance criteria
- [ ] vendor.conf skips the Pro and Insights pages; Beslintu's logo under both mascot icon names, picked by GTK
- [ ] update-notifier never auto-launches Software Updater for normal updates; release-upgrades says Prompt=never
- [ ] SSH message: Beslintu line with version and channel, no Ubuntu links or Pro advert
- [ ] Upgrade adds the diversions; remove and purge give Ubuntu's files back
- [ ] DESIGN.md, DECISIONS.md and BRANDING.md updated

## Comments
