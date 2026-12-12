#!/usr/bin/python3
"""Runs the real app-names on made-up menu folders and reads the result back
the way GNOME does, through GIO. Usage: app-names.py PATH_TO_APP_NAMES"""
import json
import os
import subprocess
import sys
import tempfile

SCRIPT = sys.argv[1]
ROOT = tempfile.mkdtemp()
APPS, SNAPS, OUT = (ROOT + d for d in ("/usr/share/applications", "/var/lib/snapd/desktop/applications", "/usr/share/ubuntu/applications"))
FAILED = False


def check(what, ok, got=""):
    global FAILED
    FAILED |= not ok
    print("PASS" if ok else "FAIL", what, "" if ok else f"\n  got: {got}")


def put(folder, name, body):
    with open(f"{folder}/{name}.desktop", "w") as f:
        f.write("[Desktop Entry]\nType=Application\nExec=true %U\n" + body)


def run(*args):
    return subprocess.run([SCRIPT, *args], env={**os.environ, "BESLINTU_APPS_ROOT": ROOT}, capture_output=True, text=True)


READ = """
import json, sys
from gi.repository import Gio
try:
    from gi.repository import GioUnix
    search = GioUnix.DesktopAppInfo.search
except (ImportError, AttributeError):
    search = Gio.DesktopAppInfo.search
d = Gio.AppInfo.get_default_for_type("application/x-sheet", False)
print(json.dumps(dict(
    apps={a.get_id(): [a.get_name(), a.should_show()] for a in Gio.AppInfo.get_all()},
    default=d and d.get_id(),
    hidden_types=[a.get_id() for a in Gio.AppInfo.get_all_for_type("application/x-math")],
    found={w: [i for g in search(w) for i in g] for w in sys.argv[1:]})))
"""


def gio(lang, *words):
    env = {**os.environ, "LANGUAGE": lang, "LC_ALL": "C.UTF-8", "LANG": "C.UTF-8", "XDG_DATA_HOME": ROOT + "/none", "XDG_CONFIG_HOME": ROOT + "/none",
           "XDG_CONFIG_DIRS": ROOT + "/none", "XDG_DATA_DIRS": ":".join(ROOT + d for d in ("/usr/share/ubuntu", "/usr/share", "/var/lib/snapd/desktop"))}
    if lang != "C":
        env["LC_ALL"] = env["LANG"] = lang + ".UTF-8"
    r = subprocess.run([sys.executable, "-c", READ, *words], env=env, capture_output=True, text=True)
    if r.returncode:
        sys.exit("FAIL reading back\n" + r.stderr)
    return json.loads(r.stdout)


for d in (APPS, SNAPS, OUT):
    os.makedirs(d)
put(APPS, "libreoffice-calc", "Name=LibreOffice Calc\nKeywords=ods;xls\nMimeType=application/x-sheet;\nActions=New;\n\n[Desktop Action New]\nName=New Spreadsheet\nExec=true\n")
put(APPS, "libreoffice-math", "Name=LibreOffice Math\nMimeType=application/x-math;\nNoDisplay=false\n")
put(APPS, "org.gnome.Papers", "Name=Document Viewer\n")
put(APPS, "other", "Name=Other\n")
put(SNAPS, "firmware-updater_firmware-updater", "Name=Firmware Updater\nName[da]=Firmwareopdatering\n")
put(OUT, "org.gnome.Yelp", "Name=Not ours\n")
put(APPS, "org.gnome.Yelp", "Name=Help\n")
subprocess.run(["update-desktop-database", APPS], check=True)
before = {f: open(f"{APPS}/{f}").read() for f in os.listdir(APPS)}
r = run()
check("runs without complaints", r.returncode == 0 and not r.stderr, r.stderr)

en = gio("C", "libreoffice", "document", "firmware", "xls")
check("English names", [en["apps"][a + ".desktop"][0] for a in ("libreoffice-calc", "org.gnome.Papers", "firmware-updater_firmware-updater", "other")]
      == ["Calc (Excel)", "PDF Viewer", "BIOS & Firmware Updates", "Other"], en)
check("the old name still finds the app", "libreoffice-calc.desktop" in en["found"]["libreoffice"] and "org.gnome.Papers.desktop" in en["found"]["document"]
      and "libreoffice-calc.desktop" in en["found"]["xls"], en["found"])
check("hidden from Show Apps, still there for its files", en["apps"]["libreoffice-math.desktop"] == ["LibreOffice Math", False] and en["hidden_types"] == ["libreoffice-math.desktop"], en)
check("default app for a file type stays", en["default"] == "libreoffice-calc.desktop", en["default"])
da = gio("da_DK", "dokumentfremviser", "firmwareopdatering", "viewer")
check("Danish names", da["apps"]["org.gnome.Papers.desktop"][0] == "PDF-læser" and da["apps"]["firmware-updater_firmware-updater.desktop"][0] == "BIOS- og firmwareopdatering", da["apps"])
check("old Danish and English names find the app on a Danish system", "org.gnome.Papers.desktop" in da["found"]["dokumentfremviser"] and "org.gnome.Papers.desktop" in da["found"]["viewer"], da["found"])
calc = open(OUT + "/libreoffice-calc.desktop").read()
check("action names stay", "[Desktop Action New]\nName=New Spreadsheet" in calc, calc)
check("someone else's file in that folder is left alone", "Not ours" in open(OUT + "/org.gnome.Yelp.desktop").read())
stamps = {f: os.stat(f"{OUT}/{f}").st_mtime_ns for f in os.listdir(OUT)}
run()
check("a second run rewrites nothing", stamps == {f: os.stat(f"{OUT}/{f}").st_mtime_ns for f in os.listdir(OUT)})

put(APPS, "org.gnome.Papers", "Name=Document Viewer\nIcon=new\n")
os.remove(APPS + "/libreoffice-calc.desktop")
run()
check("a package update comes through", "Icon=new" in open(OUT + "/org.gnome.Papers.desktop").read())
check("a removed app's copy goes too", not os.path.exists(OUT + "/libreoffice-calc.desktop"))
before.pop("libreoffice-calc.desktop"); before.pop("org.gnome.Papers.desktop")
check("originals untouched", all(open(f"{APPS}/{f}").read() == t for f, t in before.items()))
run("--remove")
check("--remove leaves nothing of ours", os.listdir(OUT) == ["org.gnome.Yelp.desktop"], os.listdir(OUT))
sys.exit(FAILED)
