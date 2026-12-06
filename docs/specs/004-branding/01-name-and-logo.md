# 01: Beslintu name and logo

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-06 23:20
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/004-branding.md`

## What to build
Every Beslintu machine names itself "Beslintu 26.04.x LTS" in Settings ›
About (with the eclipse logo), the boot menu, the text console,
`hostnamectl` and `lsb_release -d`, while `ID=ubuntu` stays. Ubuntu's
base-files updates regenerate the branded files without prompts; removing
beslintu-base restores Ubuntu's. `docs/BRANDING.md` lists every visible spot.

## Acceptance criteria
- [ ] Eclipse logo icons (`beslintu-logo`, `-text`, `-text-dark`) in hicolor, plus PNG renders
- [ ] os-release diverted and generated from Ubuntu's copy: Beslintu name, `LOGO=beslintu-logo`, `ID=ubuntu` and version fields unchanged
- [ ] A base-files update regenerates it with the new version, no conffile prompt
- [ ] `/etc/issue`, `/etc/issue.net` and `DISTRIB_DESCRIPTION` branded; `DISTRIB_ID=Ubuntu`
- [ ] GRUB menu entries say Beslintu where GRUB is installed
- [ ] Purge restores Ubuntu's files byte-for-byte
- [ ] `docs/BRANDING.md` checklist written; container test covers all of the above

## Comments
