# 029: Old installers that stay a white full screen (win32u fix)

Status: ready-for-agent
Blocked by: None
Milestone: M5
Goals: G5

## Problem

Installers made with Smart Install Maker (SIM, built on the KOL Delphi
library) open as a white full screen that can't be closed, use 60-70% CPU
and never show their wizard. This happens under Proton in both Wayland and X11
mode. It was reproduced with an installer built by SIM 5.04's own trial
version, so this is not about one program.

Cause: when Wine places a new window, `apply_window_pos` in
`dlls/win32u/window.c` looks for an "owner hint" (the window just left of and
above the new one) with `NtUserWindowFromPoint`. That call sends
`WM_NCHITTEST` to the program's windows under the point. Windows never does
that while it places a window. SIM is in the middle of `CreateWindowEx` for a
button. KOL attaches the object it is creating to the first window that gets
a message, so the full-screen background takes the button's object. From then
on, the background's paint messages go to the button. The background is never
painted, so the paint messages repeat forever, and the wizard is never shown.

Fix: the owner-hint lookup asks the server for the window under the point
without sending `WM_NCHITTEST` (`window_from_point(..., FALSE)`). A test build
of GE-Proton11-19's `win32u.so` with this change showed the SIM test
installer's background and wizard within seconds, at 7% CPU, on Xvfb and on
the owner's Wayland screen (owner, 2026-12-18).

## Decisions

- The patch (`packages/games/proton-fix/win32u-nchittest.patch`) joins the
  pinned-Proton fix of spec 026. `scripts/build-proton-fix` also builds
  `win32u.so` (x86_64 and i386); it needs freetype, fontconfig and dbus
  headers, which winewayland didn't. Its exports, NEEDED list and dlopen
  names must match the original's.
- The manifest gets two more lines; `games_proton_fix` already applies every
  line all-or-nothing. Putting the originals back covers every `*.so.orig`,
  not only `winewayland.so`.
- The fix applies in X11 mode too: `win32u.so` serves both drivers.
- The patch is offered upstream (Wine) with the other one.

## Acceptance

- [ ] `scripts/build-proton-fix` builds both drivers and both `win32u.so`;
      the manifest lists four files
- [ ] Fresh install and an existing install end with the fixed `win32u.so`
      (acceptance test checks the checksums)
- [ ] A Proton whose `win32u.so` doesn't match gets no overlay at all, and
      an earlier overlay is put back (tested)
- [ ] A SIM-built installer shows its wizard (owner, released build)
- [ ] SuperTux and a Heroic game still run (no regressions from the new
      `win32u.so`)
- [ ] Docs: DESIGN, DECISIONS 0084

## Risks and open questions

- `win32u.so` is a much larger part of Wine than the Wayland driver. A build
  that differs from GE's in configure options could change behaviour beyond
  the patch. Mitigation: same configure options as GE apart from the
  `--without` list, and the export/NEEDED/dlopen checks above.
- SIM still paints its own white panels, so with the dark Windows colours
  (decision 0076) its text is invisible; and SIM isn't DPI-aware, so it's
  blurry at 125%. Not part of this spec; noted in the backlog.

## Comments
