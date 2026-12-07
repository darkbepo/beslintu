# 01: Beslintu name and logo

Status: done
Blocked by: None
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
- [x] Eclipse logo icons (`beslintu-logo`, `-text`, `-text-dark`) in hicolor, plus PNG renders
- [x] os-release diverted and generated from Ubuntu's copy: Beslintu name, `LOGO=beslintu-logo`, `ID=ubuntu` and version fields unchanged
- [x] A base-files update regenerates it with the new version, no conffile prompt
- [x] `/etc/issue`, `/etc/issue.net` and `DISTRIB_DESCRIPTION` branded; `DISTRIB_ID=Ubuntu`
- [x] GRUB menu entries say Beslintu where GRUB is installed
- [x] Purge restores Ubuntu's files byte-for-byte
- [x] `docs/BRANDING.md` checklist written; container test covers all of the above

## Comments
- 2026-12-06 (Claude Code): Release test of 2026.12.06.12 passed (branding,
  base-files re-brand, purge byte-for-byte). GRUB entries are checked on the
  dev disk reboot (ticket 04).
- 2026-12-07 (Claude Code): Dev disk grub.cfg after 2026.12.07.1:
  `menuentry 'Beslintu GNU/Linux'` and 'Advanced options for Beslintu
  GNU/Linux'. Done.
