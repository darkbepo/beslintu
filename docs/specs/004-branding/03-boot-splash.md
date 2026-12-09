# 03: Boot splash

Status: done
Blocked by: None
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/004-branding.md`

## What to build
A Plymouth theme `beslintu`: black, the eclipse ring slowly pulsing,
"Beslintu" underneath, password and message prompts in the same style. It is
the default splash on every machine (initramfs-tools and dracut), and
removing beslintu-look brings Ubuntu's splash back.

## Acceptance criteria
- [x] Theme files in beslintu-look; default via update-alternatives above Ubuntu's
- [x] Initramfs rebuilt once in postinst (initramfs-tools or dracut; skipped in containers) and again on removal
- [x] Password prompt styled; a theme failure falls back to text
- [x] Container test: theme files, alternative, removal restores the previous default

## Comments
- 2026-12-06 (Claude Code): Built on Plymouth `two-step` instead of a script
  theme (decision 0018): same look, Plymouth's own password prompt. The
  pulsing eclipse is 60 animation frames (~1.2 MB in the initramfs). Ubuntu
  26.04 uses dracut, which ships an `update-initramfs` wrapper, so one call
  covers both kinds of machine; inside dpkg it defers to the initramfs trigger.
  Container trial on build 2026.12.06.10: default becomes beslintu (150 over
  bgrt 110), a hand-picked bgrt stays across a reinstall, no rebuild in a
  container, purge returns to bgrt and leaves no files. Still open: the real
  boot and password prompt (VM, ticket 04), and the container test run in the
  release.
- 2026-12-09 (Claude Code): The owner says the splash looks good on real
  boots and closed M3. The encrypted-disk password prompt was not seen on a
  real boot (no checked machine has an encrypted disk); moved to the backlog.
