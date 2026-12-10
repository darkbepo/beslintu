# 02: Office files

Status: done
Blocked by: None
Milestone: M6
Goals: G6, G4

Spec: `docs/specs/011-everyday-ready.md`

## What to build
`beslintu-apps` recommends LibreOffice Writer, Calc and Impress (GTK
integration, language packs for the machine's language) and the free fonts
with Microsoft's sizes (Carlito, Caladea, Liberation 2). A system registry
file makes LibreOffice save as `.docx`, `.xlsx` and `.pptx` by default and
stop asking "Keep current format"; a user's own choice wins.

## Acceptance criteria
- [x] Container test: LibreOffice and the fonts installed by `beslintu-desktop` (Recommends)
- [x] Container test: headless LibreOffice reads the default save formats as Word, Excel and PowerPoint, and the format question off
- [x] Container test: `fc-match Calibri`, `Cambria`, `Arial`, `Times New Roman`, `Courier New` give the same-size free fonts
- [x] DECISIONS: why not Microsoft's core fonts

## Comments
- 2026-12-10: The container test checks LibreOffice is a Recommends and in
  the archive, and reads the defaults from LibreOffice's no-GUI build; the full
  LibreOffice isn't installed there on every run (too big). The fonts are
  installed for real by the helper.
