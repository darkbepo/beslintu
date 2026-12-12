#!/usr/bin/python3
"""Which app opens which file, read the way GNOME does (GIO), with Beslintu's
real default lists and made-up apps. Usage: default-apps.py CONFIG_DIR"""
import json
import os
import subprocess
import sys
import tempfile

CONF = os.path.abspath(sys.argv[1])
ROOT = tempfile.mkdtemp()
APPS, USER = ROOT + "/share/applications", ROOT + "/user"
UE = "universal-edit.desktop"
FAILED = False
OLD = {"image/png": "loupe", "application/pdf": "papers", "text/plain": "gedit", "video/mp4": "totem",
       "text/html": "brave", "application/zip": "nautilus", "application/msword": "writer",
       "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "writer",
       "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "calc",
       "application/vnd.oasis.opendocument.presentation": "impress", "text/rtf": "writer"}
OURS = ["image/png", "image/jpeg", "image/heif", "image/svg+xml", "video/mp4", "video/x-matroska", "audio/mpeg", "audio/flac",
        "application/pdf", "text/plain", "text/markdown", "application/json", "text/csv", "application/x-subrip", "model/stl"]


def check(what, ok, got=""):
    global FAILED
    FAILED |= not ok
    print("PASS" if ok else "FAIL", what, "" if ok else f"\n  got: {got}")


def put(name, types):
    with open(f"{APPS}/{name}.desktop", "w") as f:
        f.write(f"[Desktop Entry]\nType=Application\nName={name}\nExec=true %f\nMimeType={';'.join(types)};\n")


def defaults():
    """type -> desktop file, in a fresh process (GIO caches)."""
    code = ("import json,sys\nfrom gi.repository import Gio\n"
            "print(json.dumps({t: (a.get_id() if (a := Gio.AppInfo.get_default_for_type(t, False)) else None) for t in sys.argv[1:]}))")
    env = {**os.environ, "XDG_CURRENT_DESKTOP": "ubuntu:GNOME", "XDG_CONFIG_HOME": USER, "XDG_CONFIG_DIRS": CONF,
           "XDG_DATA_HOME": ROOT + "/none", "XDG_DATA_DIRS": ROOT + "/share"}
    r = subprocess.run([sys.executable, "-c", code, *OURS, *OLD], env=env, capture_output=True, text=True)
    if r.returncode:
        sys.exit("FAIL reading back\n" + r.stderr)
    return json.loads(r.stdout)


os.makedirs(APPS)
os.makedirs(USER)
for app in set(OLD.values()):
    put(app, [t for t, a in OLD.items() if a == app])
with open(APPS + "/ubuntu-mimeapps.list", "w") as f:  # what Ubuntu ships
    f.write("[Default Applications]\n" + "".join(f"{t}={a}.desktop\n" for t, a in OLD.items()))

d = defaults()
check("without Universal Edit the usual apps open everything", all(d[t] == a + ".desktop" for t, a in OLD.items()), d)
put("universal-edit", OURS)
d = defaults()
check("pictures, video, music, PDF, text and 3D open in Universal Edit", all(d[t] == UE for t in OURS), d)
rest = [t for t in OLD if t not in OURS]
check("Office files, web pages and zip stay where they were", all(d[t] == OLD[t] + ".desktop" for t in rest), d)
with open(USER + "/mimeapps.list", "w") as f:
    f.write("[Default Applications]\nimage/png=loupe.desktop\n")
d = defaults()
check("a user's own choice wins, the rest unchanged", d["image/png"] == "loupe.desktop" and d["image/jpeg"] == UE, d)
sys.exit(FAILED)
