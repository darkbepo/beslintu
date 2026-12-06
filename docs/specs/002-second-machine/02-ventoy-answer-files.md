# 02: Ventoy answer files with first-boot retry

Status: done
Blocked by: None
Milestone: M2
Goals: G4

Spec: `docs/specs/002-second-machine.md`

## What to build
Two answer files for the Ubuntu 26.04 desktop installer, kept in the repo with
Ventoy's auto-install config: "Beslintu (family machine)" (stable,
`beslintu-desktop`) and "Beslintu dev disk" (testing plus `beslintu-portable`),
with the stock installer as the third choice. The installer still asks for
language, keyboard, target disk and user account; everything else is set,
including recommended third-party drivers. Installation ends by running the
published bootstrap in the new system and leaves a first-boot service that
finishes the bootstrap later if it failed (offline), then removes itself.

## Acceptance criteria
- [x] Confirmed that Ventoy's auto-install plugin works with the 26.04.1 desktop ISO's installer; if not, stop and agree a fallback with the owner
- [x] Family and dev-disk answer files with interactive locale, keyboard, storage and identity; timezone, drivers and Beslintu setup automatic
- [x] Ventoy auto-install config maps the Ubuntu ISO to both answer files and keeps the plain installer as a choice
- [x] First-boot service retries the bootstrap when online and removes itself after success
- [x] Container test: answer files parse as YAML, pass the right channel, and contain no stored password
- [x] No secrets in any file

## Comments
- 2026-12-06: Ventoy 1.1.18 turns a template that starts with `autoinstall:`
  into cloud-init NoCloud data (a CIDATA disk) plus the `autoinstall` boot
  option, with a workaround for the desktop installer's snap. The 26.04.1
  desktop installer honours `interactive-sections` (only language, keyboard,
  disk, encryption choice and account are shown). It ignores `timezone: geoip`
  (leaves UTC), so the first-boot script sets the zone from geoip.ubuntu.com.
- Offline installs have no universe/multiverse lists; the bootstrap now refreshes
  Ubuntu's lists before installing beslintu-base (released as 2026.12.06.3).
