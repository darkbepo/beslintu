#!/usr/bin/python3
"""Tests for /usr/lib/beslintu/shrink-picture (spec 017). Usage: shrink-picture.py SCRIPT"""
import os
import subprocess
import sys
import tempfile

import gi

gi.require_version("GdkPixbuf", "2.0")
from gi.repository import GdkPixbuf  # noqa: E402

SCRIPT = sys.argv[1]
bad = 0


def check(name, ok):
    global bad
    print(("PASS " if ok else "FAIL ") + name)
    bad += not ok


def picture(path, w, h, kind):
    pix = GdkPixbuf.Pixbuf.new(GdkPixbuf.Colorspace.RGB, kind == "png", 8, w, h)
    pix.fill(0xCC2020FF)
    pix.savev(path, kind, [], [])


def size(path):
    _, w, h = GdkPixbuf.Pixbuf.get_file_info(path)
    return w, h


with tempfile.TemporaryDirectory() as d:
    env = dict(os.environ, PATH="/usr/bin:/bin")  # no notify-send needed
    run = lambda *p: subprocess.run([SCRIPT, *p], capture_output=True, text=True, env=env)  # noqa: E731
    big, png, small, webp = (os.path.join(d, n) for n in ("Big photo.jpg", "shot.PNG", "icon.jpg", "pic.webp"))
    picture(big, 4000, 3000, "jpeg"); picture(png, 3000, 1000, "png")
    picture(small, 800, 600, "jpeg"); picture(webp, 2500, 2500, "webp")
    before = open(big, "rb").read()
    r = run(big)
    out = os.path.join(d, "Big photo (smaller).jpg")
    check("big JPEG: copy at 1920 wide, height kept in proportion", r.returncode == 0 and size(out) == (1920, 1440))
    check("big JPEG: original untouched", open(big, "rb").read() == before)
    check("big JPEG: the copy is a JPEG", GdkPixbuf.Pixbuf.get_file_info(out)[0].get_name() == "jpeg")
    r = run(big)
    check("second run: a new name, nothing overwritten", os.path.exists(os.path.join(d, "Big photo (smaller 2).jpg")))
    r = run(png, webp)
    check("PNG stays PNG (upper-case extension)", GdkPixbuf.Pixbuf.get_file_info(os.path.join(d, "shot (smaller).PNG"))[0].get_name() == "png")
    check("WebP stays WebP, 1920 square", size(os.path.join(d, "pic (smaller).webp")) == (1920, 1920))
    r = run(small)
    check("small picture copied unchanged", open(os.path.join(d, "icon (smaller).jpg"), "rb").read() == open(small, "rb").read())
    broken = os.path.join(d, "broken.jpg"); open(broken, "w").write("not a picture")
    r = run(broken, small)
    check("an unreadable picture fails, the rest still done", r.returncode == 1 and os.path.exists(os.path.join(d, "icon (smaller 2).jpg")))
    check("no copy of the unreadable picture left", not os.path.exists(os.path.join(d, "broken (smaller).jpg")))
sys.exit(1 if bad else 0)
