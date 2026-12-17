#!/usr/bin/env python3
"""Tests for run-windows (beslintu-games) with a fake umu-run, gamemoded
and notify-send: what it runs, where, the app-menu entries it makes and
removes, and its notifications. No real Windows program runs.

  tests/run-windows.py [RUNNER]   (default /usr/lib/beslintu/run-windows)
"""
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile

RUNNER = sys.argv[1] if len(sys.argv) > 1 else "/usr/lib/beslintu/run-windows"
FAILS = 0


def check(name, ok, detail=""):
    global FAILS
    print(("PASS " if ok else "FAIL ") + name)
    if not ok:
        FAILS += 1
        if detail:
            print("    " + str(detail).replace("\n", "\n    "))


# --- Shell links as Windows (and Wine) write them ----------------------------
def lnk(target, unicode_info=False, relative=None):
    """A minimal .lnk: header, LinkInfo with a local base path, optional
    RELATIVE_PATH string. Layout from [MS-SHLLINK]."""
    flags = 0x80  # IsUnicode
    body = b""
    if target is not None:
        flags |= 0x02  # HasLinkInfo
        vol = struct.pack("<IIII", 0x11, 3, 0, 0x10) + b"\0"
        base = target.encode("cp1252") + b"\0"
        hsize = 0x24 if unicode_info else 0x1C
        off_vol = hsize
        off_base = off_vol + len(vol)
        off_suffix = off_base + len(base)
        tail = vol + base + b"\0"
        extra = b""
        if unicode_info:
            off_ubase = hsize + len(tail)
            ubase = target.encode("utf-16-le") + b"\0\0"
            off_usuffix = off_ubase + len(ubase)
            tail += ubase + b"\0\0"
            extra = struct.pack("<II", off_ubase, off_usuffix)
        size = hsize + len(tail)
        body += struct.pack("<7I", size, hsize, 1, off_vol, off_base, 0, off_suffix) + extra + tail
    if relative is not None:
        flags |= 0x08  # HasRelativePath
        body += struct.pack("<H", len(relative)) + relative.encode("utf-16-le")
    header = struct.pack("<I16sII", 0x4C, bytes(16), flags, 0) + bytes(0x4C - 28)
    return header + body


root = tempfile.mkdtemp(prefix="run-windows-test.")
home = os.path.join(root, "home")
bin_ = os.path.join(root, "bin")
prefix = os.path.join(home, "Games", "Windows")
menu = os.path.join(home, ".local", "share", "applications", "beslintu-windows")
calls = os.path.join(root, "calls.jsonl")
notes = os.path.join(root, "notes")
os.makedirs(bin_)
os.makedirs(os.path.join(home, "Downloads"))

# notify-send: record title and body.
with open(os.path.join(bin_, "notify-send"), "w") as f:
    f.write(f"#!/bin/sh\nfor a; do case $a in --*) ;; *) printf '%s|' \"$a\" >> {notes};; esac; done; echo >> {notes}\n")
# gamemoded -rPID: record the process GameMode was asked for.
with open(os.path.join(bin_, "gamemoded"), "w") as f:
    f.write(f"#!/bin/sh\necho \"$1\" >> {root}/gamemode\n")
# umu-run: record args, env and cwd; then act out the scenario in $FAKE.
with open(os.path.join(bin_, "umu-run"), "w") as f:
    f.write(f"""#!/usr/bin/python3
import json, os, sys
open({calls!r}, "a").write(json.dumps({{"args": sys.argv[1:], "cwd": os.getcwd(),
    "prefix": os.environ.get("WINEPREFIX"), "gameid": os.environ.get("GAMEID"),
    "protonpath": os.environ.get("PROTONPATH"),
    "starting": [json.load(open(os.path.join(os.environ["BESLINTU_STARTING"], f))) for f in sorted(os.listdir(os.environ["BESLINTU_STARTING"]))]
        if os.path.isdir(os.environ.get("BESLINTU_STARTING", "/nonexistent")) else []}}) + "\\n")
p = os.environ["WINEPREFIX"]
open(os.path.join(p, "system.reg"), "a").close()
act = os.environ.get("FAKE", "ok")
if act == "fail":
    print("err:module:import_dll Library d3dx9_43.dll not found", file=sys.stderr); sys.exit(3)
if act == "install":
    pd = os.path.join(p, "drive_c", "ProgramData", "Microsoft", "Windows", "Start Menu", "Programs", "Foo Game")
    us = os.path.join(p, "drive_c", "users", "steamuser", "AppData", "Roaming", "Microsoft", "Windows", "Start Menu", "Programs")
    game = os.path.join(p, "drive_c", "Games", "Foo")
    for d in (pd, us, game, os.path.join(p, "drive_c", "Ærø Spil")):
        os.makedirs(d, exist_ok=True)
    for exe in ("Foo.exe", "unins000.exe", "Tool.exe"):
        open(os.path.join(game, exe), "w").close()
    open(os.path.join(p, "drive_c", "Ærø Spil", "Spil.exe"), "w").close()
    exec(open(os.environ['LNK_MODULE']).read())
""")
for n in ("notify-send", "gamemoded", "umu-run"):
    os.chmod(os.path.join(bin_, n), 0o755)

# The fake installer writes its shortcuts with this module's lnk().
lnk_module = os.path.join(root, "lnkwriter.py")
with open(lnk_module, "w") as f:
    f.write("import os, struct\n")
    src = open(__file__).read()
    f.write(src[src.index("def lnk("):src.index("root = tempfile")])
    f.write("""
p = os.environ["WINEPREFIX"]
pd = os.path.join(p, "drive_c", "ProgramData", "Microsoft", "Windows", "Start Menu", "Programs", "Foo Game")
us = os.path.join(p, "drive_c", "users", "steamuser", "AppData", "Roaming", "Microsoft", "Windows", "Start Menu", "Programs")
open(os.path.join(pd, "Foo Game.lnk"), "wb").write(lnk(r"c:\\games\\foo\\FOO.EXE"))
open(os.path.join(pd, "Uninstall Foo Game.lnk"), "wb").write(lnk(r"C:\\Games\\Foo\\unins000.exe"))
open(os.path.join(pd, "Remove Foo Saves.lnk"), "wb").write(lnk(r"C:\\Games\\Foo\\Foo.exe"))
open(os.path.join(pd, "Foo Manual.lnk"), "wb").write(lnk(r"C:\\Games\\Foo\\manual.pdf"))
open(os.path.join(pd, "Foo Tool.lnk"), "wb").write(lnk(None, relative=r"..\\..\\..\\..\\..\\..\\Games\\Foo\\Tool.exe"))
open(os.path.join(us, "Ærø Spil.lnk"), "wb").write(lnk("C:\\\\Ærø Spil\\\\Spil.exe", unicode_info=True))
open(os.path.join(us, "Gone.lnk"), "wb").write(lnk(r"C:\\Games\\Gone\\Gone.exe"))
""")

# Proton as vendor-apps leaves it: current -> GE-Proton<version>/proton
proton = os.path.join(root, "proton")
os.makedirs(os.path.join(proton, "GE-Proton11-17"))
open(os.path.join(proton, "GE-Proton11-17", "proton"), "w").close()
os.symlink("GE-Proton11-17", os.path.join(proton, "current"))
base_env = {"HOME": home, "PATH": f"{bin_}:/usr/bin:/bin", "LNK_MODULE": lnk_module, "LANG": "C.UTF-8",
            "BESLINTU_PROTON": os.path.join(proton, "current"), "BESLINTU_COLOR_SCHEME": "'prefer-dark'",
            "BESLINTU_WINDOWS_PREFS": os.path.join(os.path.dirname(os.path.abspath(RUNNER)), "games", "windows-prefs"),
            "BESLINTU_PROC": os.path.join(root, "noproc"), "BESLINTU_STARTING": os.path.join(root, "starting")}  # this PC's own Windows programs don't count
base_env.pop("XDG_DATA_HOME", None)


def run(arg, fake="ok", path=None, **extra):
    env = dict(base_env, FAKE=fake, **extra)
    if path:
        env["PATH"] = path
    for f in (calls, notes, os.path.join(root, "gamemode")):
        if os.path.exists(f):
            os.remove(f)
    r = subprocess.run([RUNNER, *(arg if isinstance(arg, list) else [arg])], env=env, capture_output=True, text=True, timeout=60)
    c = [json.loads(line) for line in open(calls)] if os.path.exists(calls) else []
    n = open(notes).read().strip().splitlines() if os.path.exists(notes) else []
    return r.returncode, c, n


setup = os.path.join(home, "Downloads", "setup_foo.exe")
open(setup, "w").close()
msi = os.path.join(home, "Downloads", "Bar Installer.MSI")
open(msi, "w").close()

# Without umu-launcher (helper not run yet, or offline).
nobin = os.path.join(root, "nobin")
os.makedirs(nobin)
os.symlink(os.path.join(bin_, "notify-send"), os.path.join(nobin, "notify-send"))
rc, c, n = run(setup, path=nobin)
check("no umu-launcher yet: says Windows games aren't ready, runs nothing", rc != 0 and not c and any("aren't ready" in x for x in n), (rc, c, n))

rc, c, n = run(setup, BESLINTU_PROTON=os.path.join(root, "no-proton"))
check("no Proton yet: says Windows games aren't ready, runs nothing", rc != 0 and not c and any("aren't ready" in x for x in n), (rc, c, n))

# First run of an installer.
rc, c, n = run(setup, fake="install")
check("runs the file with umu-run, nothing else", rc == 0 and len(c) == 1 and c[0]["args"] == [setup], c)
check("one Windows folder per user: ~/Games/Windows", c and c[0]["prefix"] == prefix, c)
check("umu gets a game id (umu-default)", c and c[0]["gameid"] == "umu-default", c)
check("umu uses Beslintu's Proton (the version current points at)", c and c[0]["protonpath"] == os.path.join(proton, "GE-Proton11-17"), c)
check("starts in the file's folder", c and c[0]["cwd"] == os.path.dirname(setup), c)
gml = open(os.path.join(root, "gamemode")).read().split() if os.path.exists(os.path.join(root, "gamemode")) else []
check("GameMode asked for the game's process, from outside its container (no preload)",
      len(gml) == 1 and gml[0].startswith("-r") and gml[0][2:].isdigit(), gml)
check("first time: one 'getting ready' notification, no failure one",
      len(n) == 1 and "Getting Windows games ready" in n[0], n)
check("log kept in the Windows folder", os.path.exists(os.path.join(prefix, "beslintu-run.log")))

entries = sorted(os.listdir(menu)) if os.path.isdir(menu) else []
check("app-menu entries for the installed programs only (no uninstaller, no manual)",
      entries == ["foo-game.desktop", "foo-tool.desktop", "r-spil.desktop"], entries)
foo = open(os.path.join(menu, "foo-game.desktop")).read() if "foo-game.desktop" in entries else ""
real_foo = os.path.join(prefix, "drive_c", "Games", "Foo", "Foo.exe")
check("entry: shortcut's name, runs the real file (case-insensitive path)",
      "Name=Foo Game\n" in foo and f'Exec=/usr/lib/beslintu/run-windows "{real_foo}"\n' in foo, foo)
check("entry: is a game, starts in the game's folder",
      "Categories=Game;\n" in foo and f"Path={os.path.dirname(real_foo)}\n" in foo, foo)
spil = [e for e in entries if "spil" in e]
spil_text = open(os.path.join(menu, spil[0])).read() if spil else ""
check("entry from a Unicode shortcut in the user's own Start menu", "Name=Ærø Spil\n" in spil_text and "Spil.exe" in spil_text, spil_text)
check("entry from a shortcut with only a relative path", "foo-tool.desktop" in entries)
check("no entry for a shortcut whose program isn't there", not any("gone" in e for e in entries), entries)
if shutil.which("desktop-file-validate"):
    out = subprocess.run(["desktop-file-validate"] + [os.path.join(menu, e) for e in entries], capture_output=True, text=True)
    check("entries are valid desktop files", out.returncode == 0 and not out.stdout.strip(), out.stdout + out.stderr)

# Second run: no first-time notice; an entry the game left stays.
rc, c, n = run(real_foo)
check("second run: no notification at all", rc == 0 and n == [], n)
check("app-menu entries unchanged", sorted(os.listdir(menu)) == entries)

# The program goes away (uninstalled): its entry goes at the next sync.
os.remove(real_foo)
r = subprocess.run([RUNNER, "--sync"], env=dict(base_env), capture_output=True, text=True)
check("--sync removes the entry of an uninstalled program, keeps the rest",
      r.returncode == 0 and "foo-game.desktop" not in os.listdir(menu) and "foo-tool.desktop" in os.listdir(menu), os.listdir(menu))

# .msi installers go through msiexec.
rc, c, n = run(msi)
check(".msi runs as msiexec /i FILE", c and c[0]["args"] == ["msiexec", "/i", msi], c)

# A program that fails at once.
rc, c, n = run(setup, fake="fail")
check("fails at once: one plain notification naming the file and the log",
      rc != 0 and len(n) == 1 and "couldn't start on Beslintu" in n[0] and "setup_foo.exe" in n[0] and "~/Games/Windows/beslintu-run.log" in n[0], n)
log = open(os.path.join(prefix, "beslintu-run.log")).read()
check("the failure's details are in the log", "d3dx9_43.dll not found" in log and "== exit 3" in log, log[-300:])

# A file that's gone.
rc, c, n = run(os.path.join(home, "Downloads", "missing.exe"))
check("a missing file: notification, nothing run", rc != 0 and not c and n and "isn't there" in n[0], n)

def pe_with_icon(img, w=48):
    """A minimal 64-bit PE whose resources hold one icon group with one icon."""
    rva, raw = 0x1000, 0x200
    grp = struct.pack("<HHH", 0, 1, 1) + struct.pack("<BBBBHHIH", w, w, 0, 0, 1, 32, len(img), 1)
    # root(2 types) -> type(1 id) -> lang(1) -> data entry
    def dirent(n):
        return struct.pack("<IIHHHH", 0, 0, 0, 0, 0, n)
    tree = b""
    root = dirent(2) + struct.pack("<II", 3, 0x80000000 | 32) + struct.pack("<II", 14, 0x80000000 | 56)
    t3 = dirent(1) + struct.pack("<II", 1, 0x80000000 | 80)
    t14 = dirent(1) + struct.pack("<II", 1, 0x80000000 | 104)
    l3 = dirent(1) + struct.pack("<II", 0x409, 128)
    l14 = dirent(1) + struct.pack("<II", 0x409, 144)
    tree = root + t3 + t14 + l3 + l14  # 32+24+24+24+24 = 128
    d3 = struct.pack("<IIII", rva + 160, len(img), 0, 0)
    d14 = struct.pack("<IIII", rva + 160 + len(img), len(grp), 0, 0)
    rsrc = tree + d3 + d14 + img + grp
    pe = 0x40
    opt = struct.pack("<H", 0x20B) + bytes(110) + bytes(16) + struct.pack("<II", rva, len(rsrc)) + bytes(240 - 112 - 24)
    head = (b"MZ" + bytes(0x3A) + struct.pack("<I", pe) + b"PE\0\0"
            + struct.pack("<HHIIIHH", 0x8664, 1, 0, 0, 0, len(opt), 0) + opt
            + b".rsrc\0\0\0" + struct.pack("<IIII", len(rsrc), rva, len(rsrc), raw) + bytes(16))
    return head.ljust(raw, b"\0") + rsrc


png = b"\x89PNG\r\n\x1a\n" + b"fake image"
game_dir = os.path.join(prefix, "drive_c", "Games", "Foo")
open(os.path.join(game_dir, "Foo.exe"), "wb").write(pe_with_icon(png))
rc, c, n = run("--sync")
foo = open(os.path.join(menu, "foo-game.desktop")).read()
icon = os.path.join(home, ".local", "share", "icons", "beslintu-windows", "foo-game.png")
check("the program's own icon shows in the menu and the dock",
      f"Icon={icon}\n" in foo and open(icon, "rb").read() == png and "StartupWMClass=foo.exe\n" in foo, foo)
os.remove(os.path.join(game_dir, "Foo.exe"))
run("--sync")
check("its icon goes with the program", not os.path.exists(icon))
# A 32-bit bitmap icon (most .exe icons) is saved as PNG, red stays red.
dib = struct.pack("<IiiHHIIiiII", 40, 2, 4, 1, 32, 0, 0, 0, 0, 0, 0) + bytes([0, 0, 255, 255]) * 4 + bytes(8)
open(os.path.join(game_dir, "Foo.exe"), "wb").write(pe_with_icon(dib, w=2))
run("--sync")
got = open(icon, "rb").read() if os.path.exists(icon) else b""
import zlib
raw = zlib.decompress(got[got.index(b"IDAT") + 4:got.index(b"IEND") - 8]) if got else b""
check("a bitmap icon is saved as PNG", got[:4] == b"\x89PNG" and raw[1:5] == bytes([255, 0, 0, 255]), raw[:8])
os.remove(os.path.join(game_dir, "Foo.exe")); run("--sync")

# A shortcut the installer put on Windows' desktop shows on the real one.
wdesk = os.path.join(prefix, "drive_c", "users", "steamuser", "Desktop"); os.makedirs(wdesk, exist_ok=True)
sys.path.insert(0, os.path.dirname(lnk_module))
open(os.path.join(game_dir, "Foo.exe"), "w").close()
open(os.path.join(wdesk, "Foo Game.lnk"), "wb").write(lnk(r"C:\\Games\\Foo\\Foo.exe"))
desk = os.path.join(root, "Desktop")
icon_on_desk = os.path.join(desk, "desktop-foo-game.desktop")
run("--sync", BESLINTU_DESKTOP=desk)
d = open(icon_on_desk).read() if os.path.exists(icon_on_desk) else ""
check("an installer's desktop shortcut shows on the desktop, ready to start",
      "Name=Foo Game\n" in d and "Foo.exe" in d and os.stat(icon_on_desk).st_mode & 0o111, d)
os.remove(icon_on_desk); run("--sync", BESLINTU_DESKTOP=desk)
check("one the user deleted stays deleted", not os.path.exists(icon_on_desk))
os.remove(os.path.join(prefix, "beslintu-desktop-icons")); mine = "[Desktop Entry]\nName=mine\n"
open(icon_on_desk, "w").write(mine); run("--sync", BESLINTU_DESKTOP=desk)
check("a file of the user's own with that name is left alone", open(icon_on_desk).read() == mine)
os.remove(icon_on_desk); run("--sync", BESLINTU_DESKTOP=desk)
os.remove(os.path.join(wdesk, "Foo Game.lnk")); run("--sync", BESLINTU_DESKTOP=desk)
check("it goes when the program's shortcut goes", os.path.exists(desk) and not os.path.exists(icon_on_desk))
os.remove(os.path.join(game_dir, "Foo.exe"))

# A scaled screen: GNOME asks X11 apps for 192 DPI (Xft.dpi). A new Windows
# folder is made with that DPI; an existing one gets it, and the desktop's
# look, written into its registry before the program runs.
with open(os.path.join(bin_, "xrdb"), "w") as f:
    f.write("#!/bin/sh\nprintf 'Xft.antialias:\\t1\\nXft.dpi:\\t192\\n'\n")
os.chmod(os.path.join(bin_, "xrdb"), 0o755)
game = os.path.join(home, "Downloads", "dpi.exe"); open(game, "w").close()
rc, c, n = run(game)
check("new Windows folder: made with DPI 192, then the program",
      len(c) == 2 and c[0]["args"] == ["reg", "add", "HKCU\\Control Panel\\Desktop", "/v", "LogPixels", "/t", "REG_DWORD", "/d", "192", "/f"]
      and c[1]["args"] == [game], c)
os.makedirs(os.path.join(prefix, "pfx"), exist_ok=True)
ureg = os.path.join(prefix, "pfx", "user.reg")
with open(ureg, "w") as f:
    f.write('WINE REGISTRY Version 2\n\n[Control Panel\\\\Desktop] 1797275375\n"ActiveWndTrackTimeout"=dword:00000000\n"LogPixels"=dword:00000060\n\n'
            '[Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\ThemeManager] 1\n"ThemeActive"="1"\n\n[Software\\\\Wine] 1\n')
rc, c, n = run(game)
r = open(ureg).read()
check("existing folder: DPI and dark look written, no extra Windows start",
      len(c) == 1 and c[0]["args"] == [game] and '"LogPixels"=dword:000000c0' in r and '"ThemeActive"="0"' in r
      and '"ActiveTitle"="48 48 48"' in r and '"ActiveWndTrackTimeout"=dword:00000000' in r and r.count("[Control Panel\\\\Desktop]") == 1, r)
open(ureg, "w").write(r.replace('"ActiveTitle"="48 48 48"', '"ActiveTitle"="1 2 3"'))
run(game)
check("a colour the user changed stays", '"ActiveTitle"="1 2 3"' in open(ureg).read())
run(game, BESLINTU_COLOR_SCHEME="'default'")
check("the desktop switched to light: light look", '"ActiveTitle"="235 235 235"' in open(ureg).read())
os.remove(os.path.join(bin_, "xrdb"))

# Dock icons (spec 026): GNOME takes no window icons over Wayland, so every
# Windows program gets a hidden entry named after its file, unless an entry
# of its own (app menu, Heroic) already names that window.
def pe(subsystem):
    """A minimal PE file: MZ, PE header at 0x40, this subsystem."""
    d = bytearray(512)
    d[:2] = b"MZ"; struct.pack_into("<I", d, 0x3c, 0x40); d[0x40:0x44] = b"PE\0\0"
    struct.pack_into("<H", d, 0x40 + 24 + 68, subsystem)
    return bytes(d)
hidden = os.path.join(home, ".local", "share", "applications", "beslintu-windows-hidden")
heroic = os.path.join(home, "Games", "Heroic")
drive_c = os.path.join(prefix, "pfx", "drive_c")
put = lambda path, data: (os.makedirs(os.path.dirname(path), exist_ok=True), open(path, "wb").write(data))
put(os.path.join(drive_c, "Program Files", "Bar", "BarLauncher.exe"), pe(2))
put(os.path.join(drive_c, "Program Files", "Bar", "bartool.exe"), pe(3))           # a console program
put(os.path.join(drive_c, "Program Files", "Bar", "unins000.exe"), pe(2))          # an uninstaller
put(os.path.join(drive_c, "windows", "system32", "calc.exe"), pe(2))               # Windows itself
put(os.path.join(heroic, "Baz", "Baz.exe"), pe(2))
put(os.path.join(heroic, "Prefixes", "Baz", "pfx", "drive_c", "q.exe"), pe(2))
put(os.path.join(home, ".local", "share", "applications", "beslintu-heroic", "own.desktop"),
    b"[Desktop Entry]\nName=Own\nStartupWMClass=own.exe\n")
put(os.path.join(drive_c, "Own", "Own.exe"), pe(2))
png = b"\x89PNG\r\n\x1a\n" + bytes(40)
put(os.path.join(drive_c, "Qux", "bin", "Qux2.exe"), pe(2))                         # no icon of its own
put(os.path.join(drive_c, "Qux", "qux.ico"), struct.pack("<HHHBBBBHHII", 0, 1, 1, 0, 0, 0, 0, 1, 32, len(png), 22) + png)
run("--sync", BESLINTU_HEROIC_GAMES=heroic)
names = sorted(os.listdir(hidden)) if os.path.isdir(hidden) else []
entry = lambda n: open(os.path.join(hidden, n)).read()
check("a program's window gets a hidden entry with its file name",
      "exe-barlauncher.exe.desktop" in names and "StartupWMClass=barlauncher.exe\n" in entry("exe-barlauncher.exe.desktop")
      and "NoDisplay=true\n" in entry("exe-barlauncher.exe.desktop"), names)
check("Heroic's games too, not their Windows folders", "exe-baz.exe.desktop" in names and "exe-q.exe.desktop" not in names, names)
check("none for console programs, uninstallers or Windows itself",
      not {"exe-bartool.exe.desktop", "exe-unins000.exe.desktop", "exe-calc.exe.desktop"} & set(names), names)
check("a program without an icon takes the matching .ico from its folder",
      "exe-qux2.exe.desktop" in names and re.search(r"^Icon=.*exe-qux2\.exe\.png$", entry("exe-qux2.exe.desktop"), re.M)
      and open(re.search(r"^Icon=(.*)$", entry("exe-qux2.exe.desktop"), re.M).group(1), "rb").read() == png, names)
check("none for a program whose own entry names its window", "exe-own.exe.desktop" not in names, names)
check("Wine's Notepad gets a text editor icon",
      "exe-notepad.exe.desktop" in names and "Icon=accessories-text-editor\n" in entry("exe-notepad.exe.desktop")
      and "StartupWMClass=notepad.exe\n" in entry("exe-notepad.exe.desktop"), names)
os.remove(os.path.join(drive_c, "Program Files", "Bar", "BarLauncher.exe"))
run("--sync", BESLINTU_HEROIC_GAMES=heroic)
check("its hidden entry goes with the program", not os.path.exists(os.path.join(hidden, "exe-barlauncher.exe.desktop")))
new = os.path.join(home, "Downloads", "Newgame.exe"); put(new, pe(2))
run(new)
check("a program started by double-click has its hidden entry before it runs, kept after",
      os.path.exists(os.path.join(hidden, "exe-newgame.exe.desktop")))
os.remove(new); run("--sync", BESLINTU_HEROIC_GAMES=heroic)
check("and removed once the program's file is gone", not os.path.exists(os.path.join(hidden, "exe-newgame.exe.desktop")))

# Started by the kernel (binfmt_misc) for an .exe with the executable flag:
# the program's own arguments come after its path.
new = os.path.join(home, "Downloads", "Argsgame.exe"); put(new, pe(2))
rc, c, n = run([new, "-windowed", "two words"])
check("a program's own arguments are passed on", c and c[0]["args"][-3:] == [new, "-windowed", "two words"], c)

# Files: the program's icon as its thumbnail.
thumb = os.path.join(root, "thumb.png")
put(os.path.join(home, "Downloads", "Icongame.exe"), pe_with_icon(dib, w=2))
rc, c, n = run(["--thumbnail", os.path.join(home, "Downloads", "Icongame.exe"), thumb, "128"])
t = open(thumb, "rb").read() if os.path.exists(thumb) else b""
check("a thumbnail of an .exe is its icon, as PNG, and nothing runs", rc == 0 and t[:4] == b"\x89PNG" and not c, (rc, t[:8], c))
if os.path.exists(thumb):
    os.remove(thumb)
rc, c, n = run(["--thumbnail", new, thumb, "128"])
check("no icon: no thumbnail (Files shows its own)", rc != 0 and not os.path.exists(thumb), rc)

# The right-click "Desktop shortcut": an app-menu entry and a desktop icon.
desk_dir = os.path.join(home, "Skrivebord")
sc = os.path.join(home, "Games", "Hollow Knight - Silksong", "Hollow Knight Silksong.exe")
put(sc, pe_with_icon(dib, w=2))
rc, c, n = run(["--shortcut", sc], BESLINTU_DESKTOP=desk_dir)
own = [f for f in os.listdir(menu) if f.startswith("own-")]
on_desk = [f for f in os.listdir(desk_dir) if f.startswith("own-")] if os.path.isdir(desk_dir) else []
entry = open(os.path.join(menu, own[0])).read() if own else ""
check("a shortcut: an app-menu entry named after the program, with its icon, nothing run",
      rc == 0 and not c and "Name=Hollow Knight Silksong\n" in entry and "Icon=/" in entry
      and f'Exec={RUNNER if False else "/usr/lib/beslintu/run-windows"} "' in entry, (rc, own, entry))
check("  and the same on the desktop, ready to start", on_desk == own and os.access(os.path.join(desk_dir, on_desk[0]), os.X_OK), on_desk)
check("  one notification says where", n and "desktop" in n[0].lower(), n)
run("--sync", BESLINTU_DESKTOP=desk_dir)
check("  kept by the menu sync (it isn't from a Start menu)", os.path.exists(os.path.join(menu, own[0])) and os.path.exists(os.path.join(desk_dir, own[0])))
os.remove(sc); run("--sync", BESLINTU_DESKTOP=desk_dir)
check("  both go once the program's file is gone", not os.path.exists(os.path.join(menu, own[0])) and not os.path.exists(os.path.join(desk_dir, own[0])))

# Another Windows program running: the new one says it waits.
fp = os.path.join(root, "proc")
for pid, argv in (("4242", ["/usr/bin/python3", "/usr/lib/beslintu/run-windows", "/home/u/Desktop/Setup.exe"]),
                  ("4343", ["/usr/bin/python3", "/usr/bin/umu-run", "/x/other.exe"])):
    os.makedirs(os.path.join(fp, pid))
    open(os.path.join(fp, pid, "cmdline"), "wb").write(b"\0".join(a.encode() for a in argv) + b"\0")
rc, c, n = run(setup, BESLINTU_PROC=fp)
check("another program running: one notification names it, then it runs",
      rc == 0 and len(c) == 1 and any("Waiting for Setup.exe to close" in x for x in n), n)
rc, c, n = run(setup, BESLINTU_PROC=os.path.join(root, "noproc"))
check("  nothing running: no waiting notification", not any("Waiting" in x for x in n), n)

# The loading indicator: a file per program while it runs, gone after.
rc, c, n = run(setup)
st = c[0]["starting"] if c else []
check("while starting, the loading indicator's file names the program and its window class",
      len(st) == 1 and st[0]["name"] == "setup_foo.exe" and st[0]["classes"] == ["setup_foo.exe"]
      and st[0]["pid"] > 0 and st[0]["started"] > 0, st)
check("  gone once the program has ended", not os.listdir(os.path.join(root, "starting")))
rc, c, n = run(["--window", msi], BESLINTU_SCREEN_SIZE="1920x1080")
check("  an .msi in a window also ends at msiexec's or the window's own",
      c and c[0]["starting"][0]["classes"] == ["bar installer.msi", "msiexec.exe", "explorer.exe"], c and c[0]["starting"])

# "Run in a window" (spec 028): Wine's virtual desktop, 80 % of the screen.
w_exe = os.path.join(home, "Downloads", "Old Setup.exe")
open(w_exe, "w").close()
rc, c, n = run(["--window", w_exe], BESLINTU_SCREEN_SIZE="2560x1600")
win = "Z:" + w_exe.replace("/", "\\")
check("in a window: explorer's desktop at 80 % of the screen, named after the program, the file inside",
      rc == 0 and len(c) == 1 and c[0]["args"] == ["explorer", "/desktop=Old_Setup,2048x1280", win], c)
check("  same Windows folder, started in the file's folder", c and c[0]["prefix"] == prefix and c[0]["cwd"] == os.path.dirname(w_exe), c)
rc, c, n = run(["--window", msi], BESLINTU_SCREEN_SIZE="1920x1080")
check("  an .msi through msiexec inside the window",
      rc == 0 and c and c[0]["args"] == ["explorer", "/desktop=Bar_Installer,1536x864", "msiexec", "/i",
                                         "Z:" + msi.replace("/", "\\")], c)
rc, c, n = run(["--window", w_exe], BESLINTU_SCREEN_SIZE="")
check("  screen size unknown: 1280x800", c and c[0]["args"][1] == "/desktop=Old_Setup,1280x800", c)
odd = os.path.join(home, "Downloads", "a,b=c.exe")
open(odd, "w").close()
rc, c, n = run(["--window", odd], BESLINTU_SCREEN_SIZE="1366x768")
check("  spaces, commas and = become _ in the window's name; sizes even", c and c[0]["args"][1] == "/desktop=a_b_c,1092x614", c)

shutil.rmtree(root)
print("ALL PASSED" if FAILS == 0 else f"{FAILS} FAILED")
sys.exit(1 if FAILS else 0)
