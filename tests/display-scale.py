#!/usr/bin/python3
# Tests /usr/lib/beslintu/display-scale (spec 019) against made-up /sys and
# /etc trees, with real panel EDIDs next to this file: the ROG Ally's 7"
# panel, the owner's 14" ThinkPad panel and a Samsung TV.
# Prints PASS/FAIL lines; exit 1 on any failure.
#   display-scale.py [SCRIPT]
import importlib.machinery, importlib.util, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    HERE, "../packages/look/usr/lib/beslintu/display-scale")
loader = importlib.machinery.SourceFileLoader("display_scale", SCRIPT)
spec = importlib.util.spec_from_loader("display_scale", loader)
D = importlib.util.module_from_spec(spec)
loader.exec_module(D)
edid = lambda n: open(os.path.join(HERE, f"edid-{n}.bin"), "rb").read()
failed = 0


def check(name, ok):
    global failed
    print(("PASS  " if ok else "FAIL  ") + name)
    failed += not ok


def tree(panels, existing=None):
    """A root with these {sysfs name: (status, edid bytes)} and maybe a file."""
    root = tempfile.mkdtemp()
    for n, (status, data) in panels.items():
        os.makedirs(f"{root}/sys/class/drm/{n}")
        open(f"{root}/sys/class/drm/{n}/status", "w").write(status + "\n")
        open(f"{root}/sys/class/drm/{n}/edid", "wb").write(data)
    if existing is not None:
        os.makedirs(f"{root}/etc/xdg")
        open(f"{root}/etc/xdg/monitors.xml", "w").write(existing)
    return root


def run(root, *args):
    subprocess.run([sys.executable, SCRIPT, *args], check=True,
                   env={**os.environ, "BESLINTU_ROOT": root})
    try:
        return open(f"{root}/etc/xdg/monitors.xml").read()
    except OSError:
        return None


ally = D.parse_edid(edid("rog-ally"))
check("Ally panel read as Mutter names it (TMX, TL070FVXS01-0, 0x00000000), 1920x1080 at 119.999 Hz, 158x95 mm",
      ally and (ally["vendor"], ally["product"], ally["serial"], ally["width"], ally["height"],
                f"{ally['rate']:.3f}", ally["width_mm"], ally["height_mm"]) ==
      ("TMX", "TL070FVXS01-0", "0x00000000", 1920, 1080, "119.999", 158, 95))
tp = D.parse_edid(edid("thinkpad-14"))
check("ThinkPad panel read: 1920x1200, about 14\"", tp and (tp["width"], tp["height"]) == (1920, 1200) and
      13.5 < (tp["width_mm"] ** 2 + tp["height_mm"] ** 2) ** 0.5 / 25.4 < 14.5)
check("rule: Ally panel -> 1.5", D.scale_for("eDP-1", ally) == 1.5)
check("rule: 14\" laptop -> nothing", D.scale_for("eDP-1", tp) is None)
check("rule: TV on HDMI -> nothing", D.scale_for("HDMI-1", D.parse_edid(edid("samsung-40"))) is None)
check("rule: a small screen on HDMI is no built-in panel -> nothing", D.scale_for("HDMI-1", ally) is None)
portrait = dict(ally, width=1080, height=1920, width_mm=95, height_mm=158)
check("rule: portrait-native panel -> nothing (would need a rotation)", D.scale_for("eDP-1", portrait) is None)
check("rule: small 1280x800 panel -> nothing", D.scale_for("eDP-1", dict(ally, width=1280, height=800)) is None)
check("no EDID -> nothing", D.parse_edid(b"") is None and D.scale_for("eDP-1", None) is None)

out = run(tree({"card1-eDP-1": ("connected", edid("rog-ally")),
                "card1-DP-1": ("disconnected", b"")}))
check("Ally: system layout written at 1.5 for its panel",
      out is not None and out.startswith(D.MARK) and "<scale>1.5</scale>" in out and
      "<connector>eDP-1</connector>" in out and "<vendor>TMX</vendor>" in out and
      "<product>TL070FVXS01-0</product>" in out and "<serial>0x00000000</serial>" in out and
      "<rate>119.999</rate>" in out and "<width>1920</width>" in out)
check("ThinkPad: no system layout", run(tree({"card1-eDP-1": ("connected", edid("thinkpad-14"))})) is None)
check("Ally: someone else's system layout is never touched",
      run(tree({"card1-eDP-1": ("connected", edid("rog-ally"))}, "<monitors/>\n")) == "<monitors/>\n")
r = tree({"card1-eDP-1": ("connected", edid("thinkpad-14"))}, D.MARK + "\nold\n")
check("ours, but the panel no longer qualifies: removed", run(r) is None)
r = tree({"card1-eDP-1": ("connected", edid("rog-ally"))}, D.MARK + "\nold\n")
check("ours, outdated: replaced", "<scale>1.5</scale>" in (run(r) or ""))
check("--remove takes our file away", run(r, "--remove") is None)
check("two built-in panels: nothing", run(tree({"card1-eDP-1": ("connected", edid("rog-ally")),
                                                "card1-eDP-2": ("connected", edid("rog-ally"))})) is None)
check("panel disconnected: nothing", run(tree({"card1-eDP-1": ("disconnected", edid("rog-ally"))})) is None)
# Early at boot the graphics driver may not have made its connectors yet (on
# the Ally the service ran 0.4 s before the panel appeared): our file stays,
# and the udev rule runs the step again once a connector appears.
r = tree({}, D.MARK + "\nkept\n")
check("no connectors yet (graphics driver not up): our file kept", run(r) == D.MARK + "\nkept\n")
r = tree({"card1-DP-1": ("disconnected", b"")}, D.MARK + "\nold\n")
check("connectors but no built-in panel (a desktop): ours removed", run(r) is None)
sys.exit(1 if failed else 0)
