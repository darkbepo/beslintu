# 01: Shim, wrapper and package

Status: done
Blocked by: None
Milestone: M17
Goals: G6, G2

**What to build:** `beslintu-parsec` (amd64): the `avcodec_close` shim in `/usr/lib/beslintu/parsec/`, the `parsecd` wrapper, the diversion of `/usr/bin/parsecd`, pulled in by `beslintu-apps`.

- [x] Shim built in the package; symbol test passes (dlopen + dlsym as Parsec does)
- [x] Wrapper starts the real Parsec with the shim; only Parsec's environment changes
- [x] Container test: diversion in place after install, kept across a newer fake `parsec`, gone after removal
- [x] `beslintu-apps` depends on it; build and all existing tests pass

## Comments
- 2026-12-16: Built as `beslintu-parsec` 2026.12.16.1 (amd64; `beslintu-apps` Recommends it, install-once list for older PCs). Release test: 372 PASS, 0 FAIL, including 8 Parsec checks (diversion, shim lookup as Parsec does it, a Parsec reinstall keeps the wrapper, removal restores Parsec's own program).
