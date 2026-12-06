# 03: Release and check the card on real machines

Status: ready-for-agent
Blocked by: 02
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/003-desktop-card.md`

## What to build
The card is released to testing and checked by hand on the dev disk, then
promoted and checked on the laptop.

## Acceptance criteria
- [ ] Released to testing; the release test passes
- [ ] Dev disk: card shows top-left with this machine's disks and temperatures, windows cover it, desktop icons and right-click still work
- [ ] Turned off in Extensions, it stays off after logging out and in
- [ ] gnome-shell's idle CPU use is unchanged
- [ ] Promoted; the laptop shows the card after its update

## Comments
