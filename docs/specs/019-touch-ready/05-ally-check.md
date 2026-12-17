# 05: Check on the Ally

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-17 20:19
Milestone: M13
Goals: G9, G2

## What
After release and promote, on `ssh ally`: 150% after one log out and in; the friend taps fields in Brave, Files and Settings and unlocks by touch after three sleeps. Logs checked for keyboard errors.

## Done when
- [ ] All of the above seen on the Ally.

## Comments
- 2026-12-13: Waits for a release; the owner chose to release only once spec 020 (living wallpaper) is finished.
- 2026-12-14: 2026.12.14.2 is on stable with all of 01-04 (checked in the .deb). The Ally isn't reachable over Tailscale from the owner's current network; update it and check when home.
- 2026-12-14: 150 % confirmed on the Ally (Mutter scale 1.5) after 2026.12.14.10. The first try failed: the boot step ran 0.4 s before amdgpu made eDP-1; it now waits for connectors and a udev rule reruns it. Still to do: touch in Brave, Files and Settings, touch unlock after three sleeps, keyboard errors in the logs.
