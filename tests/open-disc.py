#!/usr/bin/env python3
"""Tests for open-disc (beslintu-games, spec 028) with a fake udisksctl,
gio and notify-send, a fake /sys/block and a fake mount table: .cue parsing,
raw-to-ISO conversion, the cache, mounting and opening, cleanup.

  tests/open-disc.py [OPEN_DISC]   (default /usr/lib/beslintu/open-disc)
"""
import importlib.machinery
import importlib.util
import os
import subprocess
import sys
import tempfile
import time

TOOL = sys.argv[1] if len(sys.argv) > 1 else "/usr/lib/beslintu/open-disc"
FAILS = 0


def check(name, ok, detail=""):
    global FAILS
    print(("PASS " if ok else "FAIL ") + name)
    if not ok:
        FAILS += 1
        if detail:
            print("    " + str(detail).replace("\n", "\n    "))


def load():
    loader = importlib.machinery.SourceFileLoader("open_disc", TOOL)
    spec = importlib.util.spec_from_loader("open_disc", loader)
    mod = importlib.util.module_from_spec(spec)
    loader.exec_module(mod)
    return mod


OD = load()
T = tempfile.mkdtemp(prefix="open-disc-test.")


def write(p, data, mode="w"):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, mode) as f:
        f.write(data)
    return p


def sectors(n, mode, start=0):
    """n raw sectors whose data part is b'D' + sector number, padded."""
    off = {"MODE1/2352": 16, "MODE2/2352": 24}[mode]
    out, data = b"", b""
    for i in range(start, start + n):
        d = (b"D%07d" % i).ljust(2048, b".")
        data += d
        out += b"\x00\xff" + b"H" * (off - 2) + d + b"E" * (2352 - off - 2048)
    return out, data


# --- .cue parsing --------------------------------------------------------------
d = os.path.join(T, "cue")
write(os.path.join(d, "game.bin"), b"x", "wb")
c = write(os.path.join(d, "a.cue"), 'FILE "GAME.BIN" BINARY\n   TRACK 01 MODE1/2352\n     INDEX 01 00:00:00\n')
t = OD.parse_cue(c)
check("cue: the file is found whatever the case of its name",
      t["file"] == os.path.join(d, "game.bin") and t["mode"] == "MODE1/2352" and t["start"] == 0 and t["end"] is None, t)

write(os.path.join(d, "My Game (Disc 1).bin"), b"x", "wb")
c = write(os.path.join(d, "b.cue"), '﻿FILE "My Game (Disc 1).bin" BINARY\r\n  TRACK 01 MODE2/2352\r\n    INDEX 01 00:00:00\r\n')
t = OD.parse_cue(c)
check("cue: quoted names with spaces, Windows line ends and a BOM",
      t["file"].endswith("My Game (Disc 1).bin") and t["mode"] == "MODE2/2352", t)

c = write(os.path.join(d, "c.cue"),
          'FILE game.bin BINARY\n TRACK 01 MODE1/2352\n  INDEX 01 00:00:00\n'
          ' TRACK 02 AUDIO\n  INDEX 00 10:00:00\n  INDEX 01 10:02:00\n')
t = OD.parse_cue(c)
check("cue: a data track followed by music ends where the music's file part starts",
      t["start"] == 0 and t["end"] == (10 * 60) * 75, t)

write(os.path.join(d, "track01.bin"), b"x", "wb")
write(os.path.join(d, "track02.bin"), b"x", "wb")
c = write(os.path.join(d, "d.cue"),
          'FILE "track01.bin" BINARY\n TRACK 01 AUDIO\n  INDEX 01 00:00:00\n'
          'FILE "track02.bin" BINARY\n TRACK 02 MODE1/2352\n  INDEX 01 00:00:00\n')
t = OD.parse_cue(c)
check("cue: music first, data in its own file", t["file"].endswith("track02.bin") and t["start"] == 0, t)

c = write(os.path.join(d, "e.cue"), 'FILE "game.bin" BINARY\n TRACK 01 AUDIO\n  INDEX 01 00:00:00\n')
try:
    OD.parse_cue(c)
    check("cue: a music-only disc is refused", False, "no error")
except OD.DiscError as e:
    check("cue: a music-only disc is refused", "game data" in str(e), e)

c = write(os.path.join(d, "f.cue"), 'FILE "game.bin" BINARY\n TRACK 01 CDI/2352\n  INDEX 01 00:00:00\n')
try:
    OD.parse_cue(c)
    check("cue: an unknown track type is refused", False, "no error")
except OD.DiscError as e:
    check("cue: an unknown track type is refused", "CDI/2352" in str(e), e)

c = write(os.path.join(d, "g.cue"), 'FILE "gone.bin" BINARY\n TRACK 01 MODE1/2352\n  INDEX 01 00:00:00\n')
try:
    OD.parse_cue(c)
    check("cue: a missing .bin is refused", False, "no error")
except OD.DiscError as e:
    check("cue: a missing .bin is refused", "gone.bin" in str(e), e)

# --- conversion ----------------------------------------------------------------
for mode in ("MODE1/2352", "MODE2/2352"):
    raw, data = sectors(5, mode)
    src = write(os.path.join(T, "conv", mode.replace("/", "_") + ".bin"), raw, "wb")
    out = os.path.join(T, "conv", mode.replace("/", "_") + ".iso")
    OD.convert({"file": src, "mode": mode, "start": 0, "end": None}, out)
    with open(out, "rb") as f:
        got = f.read()
    check(f"convert {mode}: only the 2048 data bytes of each sector", got == data, (len(got), len(data)))

raw, data = sectors(6, "MODE1/2352")
src = write(os.path.join(T, "conv", "part.bin"), raw, "wb")
out = os.path.join(T, "conv", "part.iso")
OD.convert({"file": src, "mode": "MODE1/2352", "start": 1, "end": 4}, out)
with open(out, "rb") as f:
    got = f.read()
check("convert: a track's own sectors only", got == data[2048:4 * 2048], len(got))
check("convert: no half-written file left", not os.path.exists(out + ".part"))

# --- end to end with fake udisks -------------------------------------------------
BIN = write(os.path.join(T, "bin", "udisksctl"), f"""#!/usr/bin/python3
import os, sys
log = os.environ["FAKE_LOG"]
open(log, "a").write("udisksctl " + " ".join(sys.argv[1:]) + "\\n")
loops, mounts = os.environ["BESLINTU_LOOPS"], os.environ["BESLINTU_MOUNTS"]
a = sys.argv[1:]
if a[0] == "loop-setup":
    n = len(os.listdir(loops))
    os.makedirs(f"{{loops}}/loop{{n}}/loop")
    open(f"{{loops}}/loop{{n}}/loop/backing_file", "w").write(a[a.index("-f") + 1] + "\\n")
    print(f"Mapped file {{a[a.index('-f') + 1]}} as /dev/loop{{n}}.")
elif a[0] == "mount":
    dev = a[a.index("-b") + 1]
    if os.environ.get("FAKE_MOUNT_FAIL"):
        print("Error mounting: not authorized", file=sys.stderr); sys.exit(1)
    mp = "/run/media/u/GAME DISC" if dev.endswith("0") else "/run/media/u/DISC" + dev[-1]
    open(mounts, "a").write(dev + " " + mp.replace(" ", "\\\\040") + " iso9660 ro 0 0\\n")
    print(f"Mounted {{dev}} at {{mp}}")
""")
for name in ("gio", "notify-send"):
    write(os.path.join(T, "bin", name), '#!/bin/sh\necho "$(basename $0) $*" >> "$FAKE_LOG"\n')
for f in os.listdir(os.path.join(T, "bin")):
    os.chmod(os.path.join(T, "bin", f), 0o755)


def env_for(case):
    base = os.path.join(T, case)
    os.makedirs(os.path.join(base, "loops"), exist_ok=True)
    write(os.path.join(base, "mounts"), "/dev/nvme0n1p2 / ext4 rw 0 0\n")
    return dict(os.environ, PATH=os.path.join(T, "bin") + ":" + os.environ["PATH"],
                FAKE_LOG=os.path.join(base, "log"), BESLINTU_LOOPS=os.path.join(base, "loops"),
                BESLINTU_MOUNTS=os.path.join(base, "mounts"), BESLINTU_DISC_CACHE=os.path.join(base, "cache"),
                BESLINTU_DISC_WATCH="0", BESLINTU_MOUNT_WAIT="0")


def run(env, *args):
    p = subprocess.run([TOOL, *args], env=env, capture_output=True, text=True, timeout=60)
    log = open(env["FAKE_LOG"]).read() if os.path.exists(env["FAKE_LOG"]) else ""
    return p, log


# An .iso: mounted read-only straight from where it is, opened in Files.
e = env_for("iso")
iso = write(os.path.join(T, "files", "game.iso"), b"\0" * 4096, "wb")
p, log = run(e, iso)
check("iso: mounted read-only from where it is and opened in Files",
      p.returncode == 0 and f"udisksctl loop-setup -r -f {iso}" in log
      and "udisksctl mount -b /dev/loop0" in log and "gio open /run/media/u/GAME DISC" in log
      and not [f for f in (os.listdir(e["BESLINTU_DISC_CACHE"]) if os.path.isdir(e["BESLINTU_DISC_CACHE"]) else [])
               if f.endswith(".iso")],
      p.stderr + log)

open(e["FAKE_LOG"], "w").close()
p, log = run(e, iso)
check("iso: opening it again only opens its folder", p.returncode == 0 and "loop-setup" not in log
      and "mount -b" not in log and "gio open /run/media/u/GAME DISC" in log, log)

# A .cue with a raw .bin: converted once into the cache, then mounted.
e = env_for("cue")
raw, data = sectors(4, "MODE1/2352")
write(os.path.join(T, "files", "FEZ.bin"), raw, "wb")
cue = write(os.path.join(T, "files", "fez.cue"), 'FILE "fez.BIN" BINARY\n  TRACK 01 MODE1/2352\n    INDEX 01 00:00:00\n')
p, log = run(e, cue)
cache = e["BESLINTU_DISC_CACHE"]
isos = [f for f in os.listdir(cache) if f.endswith(".iso")] if os.path.isdir(cache) else []
ok = len(isos) == 1 and open(os.path.join(cache, isos[0]), "rb").read() == data
check("cue: converted once into the cache and mounted from there",
      p.returncode == 0 and ok and f"loop-setup -r -f {os.path.join(cache, isos[0]) if isos else '?'}" in log
      and "gio open" in log, p.stderr + log + str(isos))

open(e["FAKE_LOG"], "w").close()
p, log = run(e, cue)
check("cue: opening it again reuses the mounted disc", "loop-setup" not in log and "gio open" in log, log)

# Eject: the loop device goes; the next run removes the unused copy.
import shutil
shutil.rmtree(os.path.join(e["BESLINTU_LOOPS"], "loop0"))
write(e["BESLINTU_MOUNTS"], "/dev/nvme0n1p2 / ext4 rw 0 0\n")
write(os.path.join(cache, "old.iso.part"), "x")
os.utime(os.path.join(cache, "old.iso.part"), (time.time() - 7200, time.time() - 7200))
p, log = run(e, "--clean")
left = sorted(os.listdir(cache))
check("cleanup: copies no disc uses and stale half-copies are removed", [f for f in left if "iso" in f] == [], left)

# A copy still in use is kept.
e = env_for("keep")
p, log = run(e, cue)
cache = e["BESLINTU_DISC_CACHE"]
p, log = run(e, "--clean")
check("cleanup: a copy still mounted is kept", len([f for f in os.listdir(cache) if f.endswith(".iso")]) == 1,
      os.listdir(cache))

# The watcher: after eject it removes the copy by itself.
e = env_for("watch")
e["BESLINTU_DISC_WATCH"] = "0.2"
proc = subprocess.Popen([TOOL, cue], env=e, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
deadline = time.time() + 20
cache = e["BESLINTU_DISC_CACHE"]
while time.time() < deadline and not os.path.exists(os.path.join(e["BESLINTU_LOOPS"], "loop0")):
    time.sleep(0.1)
time.sleep(0.5)
shutil.rmtree(os.path.join(e["BESLINTU_LOOPS"], "loop0"), ignore_errors=True)
try:
    proc.wait(timeout=20)
except subprocess.TimeoutExpired:
    proc.kill()
check("watch: once the disc is ejected its copy is removed and open-disc ends",
      proc.returncode == 0 and not [f for f in os.listdir(cache) if f.endswith(".iso")], os.listdir(cache))

# Errors: one notification.
e = env_for("err")
bad = write(os.path.join(T, "files", "music.cue"), 'FILE "fez.bin" BINARY\n TRACK 01 AUDIO\n  INDEX 01 00:00:00\n')
p, log = run(e, bad)
check("error: a disc that can't be opened says so once", p.returncode != 0
      and log.count("notify-send") == 1 and "music.cue" in log and "udisksctl" not in log, log)

e = env_for("deny")
e["FAKE_MOUNT_FAIL"] = "1"
p, log = run(e, iso)
check("error: a refused mount says so and lets the device go", p.returncode != 0 and "notify-send" in log
      and "loop-delete -b /dev/loop0" in log, log)

print("ALL PASSED" if FAILS == 0 else f"{FAILS} FAILED")
sys.exit(1 if FAILS else 0)
