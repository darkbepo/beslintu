# 025: Parsec client works on every Beslintu PC

Status: in-progress
Blocked by: None
Milestone: M17
Goals: G6, G1, G2

## Problem Statement
Beslintu installs Parsec from Parsec's own `.deb` (decision 0006), but on
Ubuntu 26.04 the client connects, receives the first picture and quits. Its
log says `decode_frame[341] = -17`. Parsec 150-105c opens the system's FFmpeg
itself (it tries `libavcodec.so.57` up to `.62`) and looks up
`avcodec_close`, which FFmpeg 8 (`libavcodec62`, the only one in 26.04)
removed. Every Beslintu PC is affected; seen on the X13 on 2026-12-16.

## Solution
A new package, **`beslintu-parsec`** (amd64), that makes the vendor's
Parsec work with FFmpeg 8 without changing it or the system's FFmpeg:
- A tiny **shim library** in `/usr/lib/beslintu/parsec/`, named
  `libavcodec.so.62`, that adds back `avcodec_close` (a no-op that returns 0;
  `avcodec_free_context`, which Parsec also calls, still frees everything) and
  takes every other function from the real FFmpeg 8 through a link named
  `libavcodec-real.so.62` next to it.
- **`/usr/bin/parsecd` is diverted** (`dpkg-divert`) to a small wrapper that
  starts the real Parsec with that folder first in `LD_LIBRARY_PATH`. The
  diversion survives Parsec's own updates, so the menu entry, autostart and
  the daily vendor-apps update keep working unchanged.
- `beslintu-apps` (or `beslintu-desktop`) pulls it in, so every Beslintu PC
  gets it as a normal update. Removing it removes the diversion and leaves
  Parsec as the vendor shipped it.

Prototype (2026-12-16, X13, Intel UHD, FFmpeg 8.0.1): with the shim the
client reports "FFMPEG 8 Hardware" and stayed connected to the ThinkPad host
on the home network (network 3.5 ms, decode 4.4 ms on average).

## User Stories
- As the owner on any Beslintu PC, I open Parsec, connect to a host and see
  and hear it, with hardware decoding.
- As a family member, Parsec keeps working after Parsec or Beslintu updates,
  with nothing to set up.

## Implementation Decisions
- The shim is our own few lines of C, built in the package; no FFmpeg code
  is copied or redistributed (the licence question of decision 0006 does not
  arise). `Depends: libavcodec62`.
- Only Parsec sees the shim: the wrapper sets `LD_LIBRARY_PATH` for its own
  process; nothing goes into `ld.so.conf`. Programs Parsec starts (a browser
  for sign-in) inherit it, which is harmless: they find the same FFmpeg plus
  one extra function.
- The wrapper does nothing special when Parsec is missing (`exec` fails with
  the usual message) and never touches `~/.parsec`.
- First package with compiled code: `Architecture: amd64` and
  `Build-Depends: gcc` (build-essential); the repo already serves amd64.
- A decision is logged: "Parsec's client gets FFmpeg 8 through a shim".
- Exit: when Parsec ships a client that no longer needs `avcodec_close`, the
  shim stays harmless; it is removed in a later release.

## Testing Decisions
- Build test: the shim exports `avcodec_close`, and through it
  `avcodec_open2`, `avcodec_send_packet`, `avcodec_find_decoder` and
  `avcodec_free_context` resolve with `dlopen` + `dlsym`, as Parsec does
  (a small C test, run in `scripts/test`).
- Container test: install with a fake `parsec` package, the diversion and
  wrapper are in place; a newer fake `parsec` install keeps them; removing
  `beslintu-parsec` restores the vendor's `/usr/bin/parsecd`.
- Live: on the testing channel, the X13 gets the update by itself and
  connects to the ThinkPad with video and sound; then stable.

## Out of Scope
- Hosting on Beslintu PCs (the Open Parsec host): a later spec under M17,
  after parsec-host M2 (Intel and NVIDIA encoders).
- 4:4:4 colour, which needs software FFmpeg features Parsec asks for
  separately.

## Tickets (approved 2026-12-16)
01. Shim, wrapper, diversion and package (`beslintu-parsec`), with the build and container tests.
02. Release to testing; the X13 updates by itself and connects; then stable; docs (decision, README, M17).

## Comments
