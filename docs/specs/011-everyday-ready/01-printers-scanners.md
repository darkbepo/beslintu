# 01: Printers and scanners

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-10 00:45
Milestone: M6
Goals: G6, G4

Spec: `docs/specs/011-everyday-ready.md`

## What to build
`beslintu-base` recommends the Epson (`printer-driver-escpr`) and Gutenprint
(Canon and older printers) drivers and the Document Scanner app
(`simple-scan`), next to what Ubuntu already ships (CUPS, driverless
printing, `ipp-usb`, `sane-airscan`, HPLIP, brlaser, splix, foo2zjs).

## Acceptance criteria
- [ ] Container test: the new Recommends exist in the archive and are recommended; Ubuntu's printing and scanning pieces are on a desktop install
- [ ] Owner: a home printer prints and its scanner scans in Document Scanner without setup
