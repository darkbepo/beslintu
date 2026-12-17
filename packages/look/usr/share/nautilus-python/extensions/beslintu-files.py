"""Beslintu's right-click actions in Files (spec 017): Copy path, Open as
administrator (folders), Make picture smaller (JPEG, PNG, WebP) and
Desktop shortcut and Run in a window (a Windows program, with
beslintu-games). It also takes away
the checkerboard Files draws behind thumbnails, so a program's icon shows as
an icon, not as a picture on a chequered square."""

import os
import subprocess

import gi

for _v in ("4.1", "4.0"):  # Files 50 loads 4.1; asking for another version fails
    try:
        gi.require_version("Nautilus", _v)
        break
    except ValueError:
        continue
from gi.repository import GLib, GObject, Nautilus  # noqa: E402

SHRINK = os.environ.get("BESLINTU_SHRINK_PICTURE", "/usr/lib/beslintu/shrink-picture")  # tests point elsewhere
PICTURES = (".jpg", ".jpeg", ".png", ".webp")
RUN_WINDOWS = os.environ.get("BESLINTU_RUN_WINDOWS", "/usr/lib/beslintu/run-windows")
_lang = (os.environ.get("LANGUAGE") or os.environ.get("LC_ALL") or os.environ.get("LC_MESSAGES")
         or os.environ.get("LANG") or "")
DA = _lang.startswith("da")
LABELS = {
    "path": ("Copy path", "Kopiér sti"),
    "admin": ("Open as administrator", "Åbn som administrator"),
    "small": ("Make picture smaller", "Gør billedet mindre"),
    "shortcut": ("Desktop shortcut", "Genvej på skrivebordet"),
    "window": ("Run in a window", "Kør i et vindue"),
}


# Files' own style puts a checkerboard and a frame behind every thumbnail.
THUMBNAILS_PLAIN = b""".view .thumbnail, .nautilus-properties .thumbnail {
  background: none;
  box-shadow: none;
}"""


def plain_thumbnails():
    try:
        gi.require_version("Gtk", "4.0")
        gi.require_version("Gdk", "4.0")
        from gi.repository import Gdk, Gtk

        display = Gdk.Display.get_default()
        if display is None:
            return
        css = Gtk.CssProvider()
        css.load_from_bytes(GLib.Bytes.new(THUMBNAILS_PLAIN))
        Gtk.StyleContext.add_provider_for_display(display, css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION + 1)
    except (ValueError, ImportError, AttributeError):
        pass


def label(key):
    return LABELS[key][1 if DA else 0]


def local_path(f):
    if f.get_uri_scheme() != "file":
        return None
    loc = f.get_location()
    return loc.get_path() if loc is not None else None


def copy_text(text):
    gi.require_version("Gdk", "4.0")
    from gi.repository import Gdk

    Gdk.Display.get_default().get_clipboard().set(text)


def start(args):
    try:
        subprocess.Popen(args, start_new_session=True)
    except OSError:
        pass


class BeslintuFiles(GObject.GObject, Nautilus.MenuProvider):
    def __init__(self):
        super().__init__()
        plain_thumbnails()

    def get_file_items(self, files):
        paths = [local_path(f) for f in files]
        if not files or None in paths:
            return []
        items = []
        item = Nautilus.MenuItem(name="Beslintu::CopyPath", label=label("path"))
        item.connect("activate", lambda *_: copy_text("\n".join(paths)))
        items.append(item)
        if len(files) == 1 and files[0].is_directory():
            item = Nautilus.MenuItem(name="Beslintu::OpenAdmin", label=label("admin"))
            item.connect("activate", lambda *_: start(["nautilus", "--new-window", "admin://" + paths[0]]))
            items.append(item)
        if all(not f.is_directory() and p.lower().endswith(PICTURES) for f, p in zip(files, paths)):
            item = Nautilus.MenuItem(name="Beslintu::Smaller", label=label("small"))
            item.connect("activate", lambda *_: start([SHRINK, *paths]))
            items.append(item)
        if (len(files) == 1 and not files[0].is_directory() and paths[0].lower().endswith(".exe")
                and os.access(RUN_WINDOWS, os.X_OK)):
            item = Nautilus.MenuItem(name="Beslintu::WindowsShortcut", label=label("shortcut"))
            item.connect("activate", lambda *_: start([RUN_WINDOWS, "--shortcut", paths[0]]))
            items.append(item)
        if (len(files) == 1 and not files[0].is_directory() and paths[0].lower().endswith((".exe", ".msi"))
                and os.access(RUN_WINDOWS, os.X_OK)):
            item = Nautilus.MenuItem(name="Beslintu::WindowsInWindow", label=label("window"))
            item.connect("activate", lambda *_: start([RUN_WINDOWS, "--window", paths[0]]))
            items.append(item)
        return items

    def get_background_items(self, folder):
        path = local_path(folder)
        if path is None:
            return []
        item = Nautilus.MenuItem(name="Beslintu::CopyFolderPath", label=label("path"))
        item.connect("activate", lambda *_: copy_text(path))
        admin = Nautilus.MenuItem(name="Beslintu::OpenFolderAdmin", label=label("admin"))
        admin.connect("activate", lambda *_: start(["nautilus", "--new-window", "admin://" + path]))
        return [item, admin]
