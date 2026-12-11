# 02: The Beslintu Updater window

Status: done
Blocked by: None
Milestone: M9
Goals: G1, G2

## What to build
`/usr/lib/beslintu/updater/updater` (Python, GTK 4 and libadwaita, in
`beslintu-look`) and its app entry "Beslintu Updater". It runs the update
command through `pkexec` and draws its events: progress, result line,
Restart now, Details, Try again, the removals question. Software Updater's
entry is diverted aside by `beslintu-look` and given back on removal.

## Acceptance criteria
- [x] Window logic (events to texts and buttons) tested without a display
- [x] App entry found by "Software Updater"; Software Updater's entry hidden, back on removal
- [x] Screenshots: before, during, done, restart, failed, removals

## Comments
