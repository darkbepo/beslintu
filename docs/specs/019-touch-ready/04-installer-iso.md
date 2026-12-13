# 04: Keyboard and scale in the installer ISO

Status: done
Blocked by: None
Milestone: M13
Goals: G9, G2

## What
The installer ISO's live session carries the patched keyboard extension, on by default, and the small-screen scale, so the whole install can be done by touch.

## Done when
- [x] tests/iso-check checks the live session has the keyboard and its defaults.
- [x] ISO rebuilt; installer typed into by touch (VM or the Ally).

## Comments
- 2026-12-13: In the VM the live session first had no keyboard: metadata.json
  was 0600 in the checkout, so the live user couldn't read it. build-iso now
  makes the overlay readable, and iso-check fails on any unreadable live file.
  QEMU 10.2's virtio-multitouch advertises the wrong axes (no slot, no X/Y),
  so the VM check used a uinput touchscreen inside the guest instead. On the
  installer's keyboard-layout page, a tap on the test field opened the
  keyboard, X closed it, a second tap brought it back (fixed this session),
  and "qw" typed on it landed in the field.
