# 007: Full-range colour on TVs, checked once per TV

Status: in-progress
Blocked by: None
Milestone: none (owner request, every machine)
Goals: G2

## Problem Statement
On a TV over HDMI (and some monitors at TV resolutions), Intel's driver sends
limited-range colour by default, as the HDMI rules ask. Intel adds no
dithering, so gradients in videos show bands and rings (seen on the X13 with a
Samsung 40" TV, 2026-12-08). Full range fixes it, but a TV that expects limited
then crushes dark detail, and a TV can't report back which it expects. The
EDID's "RGB range selectable" flag (QS, in the CTA video capability block)
settles it only where the TV sets it; the owner's Samsung doesn't.

## Solution
A small per-user service in `beslintu-look` (gjs, started at login, watches
display changes) for every external display whose colour range Mutter reports
as **automatic** (anything set by hand is left alone) and that runs a TV
resolution (720p, 1080p, 4K and so on) with a CTA EDID extension:

- **QS flag set:** full range, applied without asking (the driver then also
  tells the TV which range it sends).
- **No QS flag:** once per TV, a notification "Colours on <TV> may look
  banded" with **Check** and **Not for this TV**. Check switches to full range
  and shows a full-screen test card on that display: black, with three very
  dark squares (8, 11 and 14 of 255, which a limited-range TV turns black)
  next to a grey reference. "I see all three" keeps full range; "Some are
  missing", Esc or closing goes back to automatic.
- The answer is remembered per TV (EDID maker, model and serial) in
  `~/.local/state/beslintu/tv-colour.json` and applied whenever that TV is
  connected again. Full range is applied as a session change, not written to
  the user's display settings, so removing the package leaves nothing behind.
- Displays without Mutter colour-range support (unknown range, e.g. drivers
  without "Broadcast RGB") and built-in screens are skipped.

## Acceptance criteria
- [x] EDID parsing (identity, name, CTA extension, QS flag) and the decision
      are a pure module tested with gjs in the release test, using the
      Samsung's real EDID and synthetic ones
- [ ] QS display: full range at login and on hotplug, no question
- [ ] No-QS display: one notification; Check shows the test card on that
      display; both answers and Esc behave as above; remembered per TV
- [x] A range set by hand (like the X13's saved full) is never touched
- [x] Service starts at login on every machine; removing beslintu-look
      removes it
- [ ] Checked on the X13 with the Samsung by the owner

## Comments
- 2026-12-09 (Claude Code): Design agreed with the owner in chat (flag check
  plus a one-time per-TV check). The Samsung (EDID 2017) has no QS flag; the
  X13 keeps its hand-saved full range, so testing there needs it set back to
  automatic for a moment.
- 2026-12-09 (Claude Code): Released in 2026.12.09.1 and promoted to stable
  at the owner's request before the TV check. On the X13 (range set back to
  automatic for the test) the service decided "ask" and showed the
  notification; the Check button and test card weren't tried, and no QS
  display was available. Open: the owner's check on the X13 (set its range
  to automatic in Settings > Displays first, or the service leaves it alone).
