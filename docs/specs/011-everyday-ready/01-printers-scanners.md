# 01: Printers and scanners

Status: done
Blocked by: None
Milestone: M6
Goals: G6, G4

Spec: `docs/specs/011-everyday-ready.md`

## What to build
`beslintu-base` recommends the Epson (`printer-driver-escpr`) and Gutenprint
(Canon and older printers) drivers and the Document Scanner app
(`simple-scan`), next to what Ubuntu already ships (CUPS, driverless
printing, `ipp-usb`, `sane-airscan`, HPLIP, brlaser, splix, foo2zjs).

## Acceptance criteria
- [x] Container test: the new Recommends exist in the archive and are recommended; Ubuntu's printing and scanning pieces are on a desktop install
- [ ] Owner, after the release: a home printer prints and its scanner scans in Document Scanner without setup
