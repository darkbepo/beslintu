# 04: NVIDIA graphics for games

Status: done
Blocked by: 01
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
- [x] Container test: with a (fake or real) NVIDIA driver package installed, the matching i386 libraries are installed; without one, nothing NVIDIA is installed
- [x] A driver version change brings the matching i386 libraries along
- [ ] Nothing NVIDIA-specific breaks a boot on a non-NVIDIA PC (checked in ticket 05)

## Comments
- 2026-12-09 (Claude Code): Built in 28f6bbf. Each helper run adds `libnvidia-gl-<N>:i386` for every amd64 `libnvidia-gl-<N>` installed without its i386 half, so a driver moving to a new N gets its i386 half on the next run. Container test: a stand-in amd64 620 package at the archive's version makes apt plan the real i386 620 package; without it nothing NVIDIA is wanted. The boot check on a non-NVIDIA PC is part of ticket 05.
