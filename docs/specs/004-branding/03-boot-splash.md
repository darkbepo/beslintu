# 03: Boot splash

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-06 23:43
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/004-branding.md`

## What to build
A Plymouth theme `beslintu`: black, the eclipse ring slowly pulsing,
"Beslintu" underneath, password and message prompts in the same style. It is
the default splash on every machine (initramfs-tools and dracut), and
removing beslintu-look brings Ubuntu's splash back.

## Acceptance criteria
- [ ] Theme files in beslintu-look; default via update-alternatives above Ubuntu's
- [ ] Initramfs rebuilt once in postinst (initramfs-tools or dracut; skipped in containers) and again on removal
- [ ] Password prompt styled; a theme failure falls back to text
- [ ] Container test: theme files, alternative, removal restores the previous default

## Comments
