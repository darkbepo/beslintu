# 06: Phone link

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-10 00:45
Milestone: M6
Goals: G6

Spec: `docs/specs/011-everyday-ready.md`

## What to build
`beslintu-apps` recommends GSConnect, and the look login script turns it on
once per user (like the status card). Also `libimobiledevice-utils` and
`ifuse`, so iPhone photos import by cable in Files.

## Acceptance criteria
- [ ] Container test: GSConnect installed and turned on once per user (turned off stays off)
- [ ] Owner: an Android phone and an iPhone with the KDE Connect app pair and send a file; iPhone photos open in Files over a cable
