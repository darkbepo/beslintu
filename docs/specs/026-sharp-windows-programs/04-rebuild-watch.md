# 04: Rebuild watch in the top bar (dev PC)

Status: in-progress
Claimed by: Claude Code · manly-nvme · 2026-12-17 22:10
Blocked by: None
Milestone: M5
Goals: G5

**What to build:** a GNOME Shell extension (`proton-watch@beslintu.github.io`) and its checker (`/usr/lib/beslintu/proton-watch`) in `beslintu-portable`, the dev disk's package (like the SSH card), turned on by the look login script. The checker reads GE's releases feed and fetches file lists only with git (GitHub's API is refused on some networks); the extension runs it a minute after login and every 6 hours. Amber at 3+ GE releases behind; red when a newer release changes `dlls/winewayland.drv` in GE's wine submodule or moves to a new Proton/Wine base. Click: tags, reason, release notes with links.

- [x] Checker tested against fake releases (none, amber, red, offline)
- [ ] Shows in the top bar on manly-nvme

## Comments
