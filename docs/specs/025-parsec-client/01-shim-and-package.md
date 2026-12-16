# 01: Shim, wrapper and package

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-16 23:20
Milestone: M17
Goals: G6, G2

**What to build:** `beslintu-parsec` (amd64): the `avcodec_close` shim in `/usr/lib/beslintu/parsec/`, the `parsecd` wrapper, the diversion of `/usr/bin/parsecd`, pulled in by `beslintu-apps`.

- [ ] Shim built in the package; symbol test passes (dlopen + dlsym as Parsec does)
- [ ] Wrapper starts the real Parsec with the shim; only Parsec's environment changes
- [ ] Container test: diversion in place after install, kept across a newer fake `parsec`, gone after removal
- [ ] `beslintu-apps` depends on it; build and all existing tests pass

## Comments
