# 02: Office files

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-10 00:45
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
- [ ] Container test: LibreOffice and the fonts installed by `beslintu-desktop` (Recommends)
- [ ] Container test: headless LibreOffice reads the default save formats as Word, Excel and PowerPoint, and the format question off
- [ ] Container test: `fc-match Calibri`, `Cambria`, `Arial`, `Times New Roman`, `Courier New` give the same-size free fonts
- [ ] DECISIONS: why not Microsoft's core fonts
