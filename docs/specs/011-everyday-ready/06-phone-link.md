# 06: Phone link

Status: done
Blocked by: None
Milestone: M6
Goals: G6

Spec: `docs/specs/011-everyday-ready.md`

## What to build
`beslintu-apps` recommends GSConnect, and the look login script turns it on
once per user (like the status card). Also `libimobiledevice-utils` and
`ifuse`, so iPhone photos import by cable in Files.

## Acceptance criteria
- [x] Container test: GSConnect installed and turned on once per user (turned off stays off)
- [ ] Owner, after the release: an Android phone and an iPhone with the KDE Connect app pair and send a file; iPhone photos open in Files over a cable

## Comments
- Owner checklist:
  - [ ] Android: install "KDE Connect" from Play Store, open it on the same
    Wi-Fi; the PC shows up; pair it from the phone; send a photo both ways
  - [ ] iPhone: install "KDE Connect" from the App Store; pair; share a file
  - [ ] iPhone by cable: plug in, tap "Trust" on the phone; it shows in Files
    with its photos
- 2026-12-10: The container test checks GSConnect is a Recommends and in the
  archive, and that the login script turns it on once (with a stand-in folder);
  GSConnect itself isn't installed there (it pulls in GNOME Shell).
