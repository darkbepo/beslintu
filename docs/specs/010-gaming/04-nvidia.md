# 04: NVIDIA graphics for games

Status: in-progress
Blocked by: 01
Claimed by: Claude Code · manly-nvme · 2026-12-09 22:49
Milestone: M5
Goals: G5, G2

Spec: `docs/specs/010-gaming.md`

## What to build
On a machine with Ubuntu's NVIDIA driver installed, the matching 32-bit NVIDIA
libraries (`libnvidia-gl-<version>:i386`, 620 on 26.04 today) are installed
too, and follow the driver when it moves to a new version. This follows the
portable disk's per-machine NVIDIA rule: nothing in `beslintu-games` assumes
NVIDIA is there, and a disk that boots on an AMD or Intel PC afterwards still
works.

## Acceptance criteria
- [ ] Container test: with a (fake or real) NVIDIA driver package installed, the matching i386 libraries are installed; without one, nothing NVIDIA is installed
- [ ] A driver version change brings the matching i386 libraries along
- [ ] Nothing NVIDIA-specific breaks a boot on a non-NVIDIA PC (checked in ticket 05)
