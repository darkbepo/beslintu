#!/usr/bin/python3
# Tests windows-prefs (spec 026 ticket 03) on made-up prefixes: DPI from
# GNOME's scale in Wayland mode and from Xft.dpi otherwise, the Ubuntu Sans
# window fonts, values Wine wrapped over several lines, and a user's own
# changes kept. Prints PASS/FAIL lines; exit 1 on any failure.
#   windows-prefs.py [SCRIPT]
import importlib.machinery, importlib.util, os, struct, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    HERE, "../packages/games/usr/lib/beslintu/games/windows-prefs")
loader = importlib.machinery.SourceFileLoader("windows_prefs", SCRIPT)
spec = importlib.util.spec_from_loader("windows_prefs", loader)
W = importlib.util.module_from_spec(spec)
loader.exec_module(W)
failed = 0

USER = r'''WINE REGISTRY Version 2
;; All keys relative to \\User\\S-1-5-21-0-0-0-1000

#arch=win64

[Control Panel\\Desktop] 1734450000
"LogPixels"=dword:000000c0
"Wallpaper"=""

[Control Panel\\Desktop\\WindowMetrics] 1734450000
"CaptionFont"=hex:f5,ff,ff,ff,00,00,00,00,00,00,00,00,00,00,00,00,bc,02,00,00,\
  00,00,00,01,00,00,00,00,54,00,61,00,68,00,6f,00,6d,00,61,00,00,00,00,00,00,\
  00,00,00,00,00,00,00,00,00,00,00,00,00,00,00,00,00,00,00,00,00,00,00,00,00,\
  00,00,00,00,00,00,00,00,00,00,00,00,00,00,00
"ScrollWidth"="-240"
'''
SYSTEM = r'''WINE REGISTRY Version 2
;; All keys relative to \\Machine

[Software\\Microsoft\\Windows NT\\CurrentVersion\\FontSubstitutes] 1734450000
"MS Shell Dlg"="Tahoma"
"MS Shell Dlg 2"="Tahoma"
"Times"="Times New Roman"
'''


def check(name, ok):
    global failed
    print(("PASS  " if ok else "FAIL  ") + name)
    failed += not ok


def prefix():
    p = tempfile.mkdtemp()
    os.makedirs(f"{p}/pfx")
    open(f"{p}/pfx/user.reg", "w").write(USER)
    open(f"{p}/pfx/system.reg", "w").write(SYSTEM)
    return p


def env(**kw):
    for k in ("BESLINTU_PROTON_WAYLAND", "BESLINTU_SCREEN_SCALE", "BESLINTU_SCREEN_DPI"):
        os.environ.pop(k, None)
    os.environ.update({k: str(v) for k, v in kw.items()})


def font_height(text, name):
    v = W.get_value(text, r"Control Panel\Desktop\WindowMetrics", name)
    data = bytes(int(b, 16) for b in v[4:].split(","))
    return struct.unpack("<i", data[:4])[0], data[28:92].decode("utf-16-le", "ignore").split("\0")[0], len(data)


# --- DPI -----------------------------------------------------------------------
for scale, dpi in ((1.0, 96), (1.25, 120), (2.0, 192)):
    env(BESLINTU_PROTON_WAYLAND=1, BESLINTU_SCREEN_SCALE=scale, BESLINTU_SCREEN_DPI=192)
    check(f"Wayland mode at {int(scale * 100)} %: DPI {dpi}", W.target_dpi() == dpi)
env(BESLINTU_PROTON_WAYLAND=0, BESLINTU_SCREEN_SCALE=1.25, BESLINTU_SCREEN_DPI=192)
check("X11 mode: DPI is Xft.dpi", W.target_dpi() == 192)
env(BESLINTU_PROTON_WAYLAND=1, BESLINTU_SCREEN_SCALE="nonsense")
check("unknown scale: DPI left alone", W.target_dpi() is None)

# Wayland mode follows Proton's user_settings.py in a Wayland session.
d = tempfile.mkdtemp()
env()
os.environ["XDG_SESSION_TYPE"] = "wayland"
W.PROTON = d
check("no user_settings.py: X11 mode", not W.wayland_mode())
open(f"{d}/user_settings.py", "w").write('user_settings = {"PROTON_ENABLE_WAYLAND": "1"}\n')
check("user_settings.py turns Wayland on: Wayland mode", W.wayland_mode())
os.environ["XDG_SESSION_TYPE"] = "x11"
check("an X11 session: X11 mode", not W.wayland_mode())

# --- fonts ---------------------------------------------------------------------
p = prefix()
check("first run updates", W.apply(p, 120, "dark") == "updated")
user, system = open(f"{p}/pfx/user.reg").read(), open(f"{p}/pfx/system.reg").read()
h, face, n = font_height(user, "CaptionFont")
check("caption font: Ubuntu Sans, 9 points at 120 DPI (15 px), 92 bytes", (h, face, n) == (-15, "Ubuntu Sans", 92))
check("all six window fonts set", all(font_height(user, f)[:2] == (-15, "Ubuntu Sans") for f in W.WINDOW_FONTS))
check("the wrapped old caption font is gone whole",
      "54,00,61,00,68,00" not in user and "\\\n  00" not in user.split("[Control Panel\\\\Desktop\\\\WindowMetrics]")[1].split("\n[")[0])
check("other WindowMetrics values kept", W.get_value(user, r"Control Panel\Desktop\WindowMetrics", "ScrollWidth") == '"-240"')
check("LogPixels 120", W.get_value(user, r"Control Panel\Desktop", "LogPixels") == "dword:00000078")
check("ClearType on", W.get_value(user, r"Control Panel\Desktop", "FontSmoothingType") == "dword:00000002"
      and W.get_value(user, r"Control Panel\Desktop", "FontSmoothing") == '"2"')
check("Segoe UI replaced by Ubuntu Sans", W.get_value(user, r"Software\Wine\Fonts\Replacements", "Segoe UI") == '"Ubuntu Sans"')
check("MS Shell Dlg (2) are Ubuntu Sans",
      W.get_value(system, r"Software\Microsoft\Windows NT\CurrentVersion\FontSubstitutes", "MS Shell Dlg") == '"Ubuntu Sans"'
      and W.get_value(system, r"Software\Microsoft\Windows NT\CurrentVersion\FontSubstitutes", "MS Shell Dlg 2") == '"Ubuntu Sans"')
check("other substitutes kept",
      W.get_value(system, r"Software\Microsoft\Windows NT\CurrentVersion\FontSubstitutes", "Times") == '"Times New Roman"')
check("Notepad starts in Ubuntu Sans Mono 11 pt, not Wine's bitmap System font",
      W.get_value(user, r"Software\Microsoft\Notepad", "lfFaceName") == '"Ubuntu Sans Mono"'
      and W.get_value(user, r"Software\Microsoft\Notepad", "iPointSize") == "dword:0000006e")
check("second run: up to date", W.apply(p, 120, "dark") == "up to date")

# The user's own font is kept until the DPI changes.
own = W.set_values(user, r"Control Panel\Desktop\WindowMetrics", {"MenuFont": W.logfont(12, 120, face="Arial")})
open(f"{p}/pfx/user.reg", "w").write(own)
check("a user's own menu font: up to date", W.apply(p, 120, "dark") == "up to date")
check("a new DPI: updated", W.apply(p, 96, "dark") == "updated")
user = open(f"{p}/pfx/user.reg").read()
check("fonts follow the new DPI (12 px at 96)", font_height(user, "MenuFont")[:2] == (-12, "Ubuntu Sans"))

# Notepad saves Wine's default back on exit; that isn't a choice.
own = W.set_values(user, r"Software\Microsoft\Notepad", {"lfFaceName": '"System"', "iPointSize": "dword:00000048"})
open(f"{p}/pfx/user.reg", "w").write(own)
W.apply(p, 120, "dark")
user = open(f"{p}/pfx/user.reg").read()
check("Wine's System font saved by Notepad is replaced",
      W.get_value(user, r"Software\Microsoft\Notepad", "lfFaceName") == '"Ubuntu Sans Mono"'
      and W.get_value(user, r"Software\Microsoft\Notepad", "iPointSize") == "dword:0000006e")
# A font the user picked in Notepad stays, also when the DPI changes.
own = W.set_values(user, r"Software\Microsoft\Notepad", {"lfFaceName": '"Courier New"', "iPointSize": "dword:00000078"})
open(f"{p}/pfx/user.reg", "w").write(own)
W.apply(p, 120, "dark")
user = open(f"{p}/pfx/user.reg").read()
check("the user's own Notepad font is kept",
      W.get_value(user, r"Software\Microsoft\Notepad", "lfFaceName") == '"Courier New"'
      and W.get_value(user, r"Software\Microsoft\Notepad", "iPointSize") == "dword:00000078")

# No DPI known: fonts and DPI untouched.
p = prefix()
W.apply(p, None, "dark")
user = open(f"{p}/pfx/user.reg").read()
check("no DPI: fonts untouched", font_height(user, "CaptionFont")[1] == "Tahoma"
      and W.get_value(user, r"Control Panel\Desktop", "LogPixels") == "dword:000000c0")

sys.exit(1 if failed else 0)
