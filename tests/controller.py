#!/usr/bin/python3
# Tests the Ally's controller helper (spec 024): recorded pad events in, what
# the virtual mouse and keyboard send out; the mode rule; the pad pick on a
# made-up /sys. Touches no device. Prints PASS/FAIL lines; exit 1 on any
# failure.
#   controller.py [SCRIPT]
import importlib.machinery, importlib.util, os, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    HERE, "../packages/handheld/usr/lib/beslintu/handheld/controller")
loader = importlib.machinery.SourceFileLoader("controller", SCRIPT)
C = importlib.util.module_from_spec(importlib.util.spec_from_loader("controller", loader))
loader.exec_module(C)
failed = 0


def check(name, ok, detail=""):
    global failed
    print(("PASS  " if ok else "FAIL  ") + name + (f"  ({detail})" if detail and not ok else ""))
    failed += not ok


class Sink:
    def __init__(self):
        self.out = []

    def key(self, code, down):
        self.out.append(("key", code, down))

    def rel(self, code, value):
        self.out.append(("rel", code, value))

    def syn(self):
        pass

    def osk(self):
        self.out.append(("osk",))

    def keys(self):
        return [o[1:] for o in self.out if o[0] == "key"]

    def rel_sum(self, code):
        return sum(o[2] for o in self.out if o[0] == "rel" and o[1] == code)


class ShellSink(Sink):
    """The handheld extension moves the pointer: velocities, not steps."""
    shell_pointer = True

    def velocity(self, vx, vy):
        self.out.append(("vel", vx, vy))

    def vels(self):
        return [o[1:] for o in self.out if o[0] == "vel"]


def fresh(sink=Sink):
    s = sink()
    return C.Pad(s), s


def press(pad, code):
    pad.event(C.EV_KEY, code, 1)
    pad.event(C.EV_KEY, code, 0)


# -- the table: buttons
for name, button, out in [("A clicks at first", C.BTN_A, C.BTN_LEFT), ("B right-clicks", C.BTN_B, C.BTN_RIGHT),
                          ("Y is Enter", C.BTN_Y, C.KEY_ENTER), ("View is Escape", C.BTN_SELECT, C.KEY_ESC)]:
    pad, s = fresh()
    press(pad, button)
    check(name, s.keys() == [(out, True), (out, False)], s.keys())

pad, s = fresh()
pad.event(C.EV_KEY, C.BTN_A, 1)
check("held A holds the click (drag)", s.keys() == [(C.BTN_LEFT, True)], s.keys())

pad, s = fresh()
press(pad, C.BTN_START)
check("Menu opens the app grid (Super+A)", s.keys() == [(C.KEY_LEFTMETA, True), (C.KEY_A, True), (C.KEY_A, False), (C.KEY_LEFTMETA, False)], s.keys())

# A follows what was used last: Enter after picking with the d-pad or left
# stick, a click after the pointer moved.
pad, s = fresh()
pad.event(C.EV_ABS, C.ABS_HAT0X, 1); pad.event(C.EV_ABS, C.ABS_HAT0X, 0)
s.out.clear(); press(pad, C.BTN_A)
check("A after the d-pad opens what is picked (Enter)", s.keys() == [(C.KEY_ENTER, True), (C.KEY_ENTER, False)], s.keys())
s.out.clear(); press(pad, C.BTN_A)
check("  and again", s.keys() == [(C.KEY_ENTER, True), (C.KEY_ENTER, False)], s.keys())
pad.event(C.EV_ABS, C.ABS_RX, 32767)
for i in range(20):
    pad.tick(i * 0.01)
pad.event(C.EV_ABS, C.ABS_RX, 0)
s.out.clear(); press(pad, C.BTN_A)
check("A after the pointer moved clicks", s.keys() == [(C.BTN_LEFT, True), (C.BTN_LEFT, False)], s.keys())
pad.event(C.EV_ABS, C.ABS_Y, 32767); pad.event(C.EV_ABS, C.ABS_Y, 0)
s.out.clear(); press(pad, C.BTN_A)
check("A after the left stick opens what is picked", s.keys() == [(C.KEY_ENTER, True), (C.KEY_ENTER, False)], s.keys())
pad, s = fresh()
pad.event(C.EV_KEY, C.BTN_A, 1)
pad.event(C.EV_ABS, C.ABS_HAT0Y, 1)
pad.event(C.EV_KEY, C.BTN_A, 0)
check("A held across a d-pad press lets go of what it pressed (the click)",
      [k for k in s.keys() if k[0] == C.BTN_LEFT] == [(C.BTN_LEFT, True), (C.BTN_LEFT, False)], s.keys())
pad, s = fresh()
pad.event(C.EV_ABS, C.ABS_HAT0X, 1); pad.event(C.EV_ABS, C.ABS_HAT0X, 0)
s.out.clear(); press(pad, C.BTN_TR)
check("RB (R1) always clicks", s.keys() == [(C.BTN_LEFT, True), (C.BTN_LEFT, False)], s.keys())
pad, s = fresh()
pad.event(C.EV_KEY, C.BTN_TR, 1)
check("held RB holds the click (drag)", s.keys() == [(C.BTN_LEFT, True)], s.keys())

pad, s = fresh()
press(pad, C.BTN_X)
check("X opens the on-screen keyboard", s.out == [("osk",)], s.out)

# triggers
pad, s = fresh()
pad.event(C.EV_ABS, C.ABS_RZ, 50)
check("RT (R2) barely pulled: nothing", s.keys() == [], s.keys())
pad.event(C.EV_ABS, C.ABS_RZ, 200)
pad.event(C.EV_ABS, C.ABS_RZ, 80)
check("RT right-clicks, and a slight let-go keeps it held", s.keys() == [(C.BTN_RIGHT, True)], s.keys())
pad.event(C.EV_ABS, C.ABS_RZ, 0)
check("RT let go: right button up", s.keys() == [(C.BTN_RIGHT, True), (C.BTN_RIGHT, False)], s.keys())
pad, s = fresh()
pad.event(C.EV_ABS, C.ABS_Z, 255, now=1.0)
pad.event(C.EV_ABS, C.ABS_Z, 0, now=1.1)
check("LT (L2): previous window (Alt+Shift+Tab)",
      s.keys() == [(C.KEY_LEFTALT, True), (C.KEY_LEFTSHIFT, True), (C.KEY_TAB, True), (C.KEY_TAB, False), (C.KEY_LEFTSHIFT, False)], s.keys())

pad, s = fresh()
pad.event(C.EV_KEY, C.BTN_A, 1)
pad.event(C.EV_KEY, C.BTN_TR, 1)
pad.event(C.EV_KEY, C.BTN_A, 0)
check("A and RB together: one click, held until both let go", s.keys() == [(C.BTN_LEFT, True)], s.keys())
pad.event(C.EV_KEY, C.BTN_TR, 0)
check("  and up when the second lets go", s.keys()[-1] == (C.BTN_LEFT, False), s.keys())

# d-pad
pad, s = fresh()
for code, value, key in [(C.ABS_HAT0Y, -1, C.KEY_UP), (C.ABS_HAT0Y, 1, C.KEY_DOWN),
                         (C.ABS_HAT0X, -1, C.KEY_LEFT), (C.ABS_HAT0X, 1, C.KEY_RIGHT)]:
    s.out.clear()
    pad.event(C.EV_ABS, code, value)
    pad.event(C.EV_ABS, code, 0)
    check(f"d-pad {value:+d} on {'Y' if code == C.ABS_HAT0Y else 'X'} is that arrow key",
          s.keys() == [(key, True), (key, False)], s.keys())
s.out.clear()
pad.event(C.EV_ABS, C.ABS_HAT0Y, -1)
pad.event(C.EV_ABS, C.ABS_HAT0Y, 1)
check("d-pad rocked up to down: up let go, down pressed",
      s.keys() == [(C.KEY_UP, True), (C.KEY_UP, False), (C.KEY_DOWN, True)], s.keys())

# bumpers: window switching
pad, s = fresh()
pad.event(C.EV_KEY, C.BTN_TL, 1, now=10.0)
pad.event(C.EV_KEY, C.BTN_TL, 0, now=10.1)
pad.event(C.EV_KEY, C.BTN_TL, 1, now=10.3)
check("LB (L1): Alt held, Tab twice",
      s.keys() == [(C.KEY_LEFTALT, True), (C.KEY_TAB, True), (C.KEY_TAB, False), (C.KEY_TAB, True), (C.KEY_TAB, False)], s.keys())
pad.tick(10.9)
check("  Alt still held 0.6 s after the last press", (C.KEY_LEFTALT, False) not in s.keys())
pad.tick(11.2)
check("  Alt let go 0.8 s after it (the window is picked)", s.keys()[-1] == (C.KEY_LEFTALT, False), s.keys())
pad, s = fresh()
pad.event(C.EV_KEY, C.BTN_TL, 1, now=1.0)
s.out.clear()
press(pad, C.BTN_A)
check("A while switching picks the window at once and doesn't click", s.keys() == [(C.KEY_LEFTALT, False)], s.keys())
s.out.clear()
press(pad, C.BTN_A)
check("  the next A clicks again", s.keys() == [(C.BTN_LEFT, True), (C.BTN_LEFT, False)], s.keys())
pad, s = fresh()
pad.event(C.EV_KEY, C.BTN_TL, 1, now=1.0)
s.out.clear()
press(pad, C.BTN_TR)
check("RB while switching picks the window too, without a click", s.keys() == [(C.KEY_LEFTALT, False)], s.keys())

# -- sticks
def run_stick(axis_x, axis_y, x, y, seconds=1.0):
    pad, s = fresh()
    pad.event(C.EV_ABS, axis_x, x)
    pad.event(C.EV_ABS, axis_y, y)
    t = 0.0
    while t <= seconds + 1e-9:
        pad.tick(t)
        t += 0.01
    return pad, s

pad, s = run_stick(C.ABS_RX, C.ABS_RY, 32767, 0)
check("right stick full right: pointer about 1200 to the right in 1 s",
      1150 <= s.rel_sum(C.REL_X) <= 1210 and s.rel_sum(C.REL_Y) == 0, (s.rel_sum(C.REL_X), s.rel_sum(C.REL_Y)))
pad, s = run_stick(C.ABS_RX, C.ABS_RY, 0, -32767)
check("right stick up: pointer up", s.rel_sum(C.REL_Y) < -1100, s.rel_sum(C.REL_Y))
pad, s = run_stick(C.ABS_RX, C.ABS_RY, 16384, 0)
half = s.rel_sum(C.REL_X)
check("half a push is much slower than half speed (the curve)", 50 < half < 300, half)
pad, s = run_stick(C.ABS_RX, C.ABS_RY, 3000, -3000)
check("a stick resting off centre (dead zone) doesn't move the pointer",
      s.rel_sum(C.REL_X) == 0 and s.rel_sum(C.REL_Y) == 0 and not pad.busy())
# left stick: arrow keys like the d-pad
pad, s = fresh()
pad.event(C.EV_ABS, C.ABS_Y, -10000)
check("left stick a little up: nothing", s.keys() == [], s.keys())
pad.event(C.EV_ABS, C.ABS_Y, -20000)
check("left stick past half up: Up held (the system repeats it)", s.keys() == [(C.KEY_UP, True)], s.keys())
pad.event(C.EV_ABS, C.ABS_Y, -13000)
check("  eased back a little: still held", s.keys() == [(C.KEY_UP, True)], s.keys())
pad.event(C.EV_ABS, C.ABS_Y, -5000)
check("  let go: Up let go", s.keys() == [(C.KEY_UP, True), (C.KEY_UP, False)], s.keys())
pad, s = fresh()
pad.event(C.EV_ABS, C.ABS_X, 30000); pad.event(C.EV_ABS, C.ABS_Y, 10000)
check("left stick right and a bit down: Right only", s.keys() == [(C.KEY_RIGHT, True)], s.keys())
pad.event(C.EV_ABS, C.ABS_X, 5000); pad.event(C.EV_ABS, C.ABS_Y, 30000)
check("  swung to down: Right let go, Down held", s.keys() == [(C.KEY_RIGHT, True), (C.KEY_RIGHT, False), (C.KEY_DOWN, True)], s.keys())
pad, s = fresh()
pad.event(C.EV_ABS, C.ABS_HAT0Y, 1)
pad.event(C.EV_ABS, C.ABS_Y, 30000)
pad.event(C.EV_ABS, C.ABS_HAT0Y, 0)
check("d-pad and left stick both down: Down held until both let go", s.keys() == [(C.KEY_DOWN, True)], s.keys())
pad, s = run_stick(C.ABS_X, C.ABS_Y, 32767, 0)
check("left stick doesn't move the pointer or scroll",
      s.rel_sum(C.REL_X) == 0 and s.rel_sum(C.REL_Y) == 0 and s.rel_sum(C.REL_WHEEL) == 0 and not pad.busy())
pad, _ = run_stick(C.ABS_RX, C.ABS_RY, 32767, 0)
check("busy while a stick is pushed", pad.busy())
pad.event(C.EV_ABS, C.ABS_RX, 0)
check("not busy once it is back", not pad.busy())

# -- the pointer through the shell (no mouse acceleration on top of the curve)
pad, s = fresh(ShellSink)
pad.event(C.EV_ABS, C.ABS_RX, 32767)
for i in range(11):
    pad.tick(i * 0.01)
v = s.vels()
check("shell: a full push asks for the top speed, no steps sent", v and v[0] == (C.SHELL_POINTER, 0.0)
      and s.rel_sum(C.REL_X) == 0, (v[:2], s.rel_sum(C.REL_X)))
check("  not again every tick while it holds", len(v) == 1, len(v))
for i in range(11, 41):
    pad.tick(i * 0.01)
check("  but again every 0.25 s, so a lost helper can't leave the pointer moving", len(s.vels()) == 2, s.vels())
pad.event(C.EV_ABS, C.ABS_RX, 16384); pad.tick(0.41)
check("  half a push: much slower than half speed", 0 < s.vels()[-1][0] < C.SHELL_POINTER / 4, s.vels()[-1])
pad.event(C.EV_ABS, C.ABS_RX, 0); pad.tick(0.42)
check("  let go: stop", s.vels()[-1] == (0.0, 0.0) and not pad.busy(), s.vels()[-1])
pad.event(C.EV_ABS, C.ABS_RX, 32767); pad.tick(0.5)
s.out.clear(); press(pad, C.BTN_A)
check("  A after the pointer moved clicks", s.keys() == [(C.BTN_LEFT, True), (C.BTN_LEFT, False)], s.keys())
s.out.clear(); pad.set_desktop(False)
check("  into game mode: the pointer stops", s.vels() == [(0.0, 0.0)], s.vels())
pad, s = fresh(ShellSink)
s.shell_pointer = False
pad.event(C.EV_ABS, C.ABS_RX, 32767)
for i in range(101):
    pad.tick(i * 0.01)
check("without the shell: steps through the virtual mouse, as before",
      s.vels() == [] and 1150 <= s.rel_sum(C.REL_X) <= 1210, (s.vels()[:1], s.rel_sum(C.REL_X)))

# -- game mode
pad, s = fresh()
pad.event(C.EV_KEY, C.BTN_A, 1)
pad.event(C.EV_ABS, C.ABS_HAT0X, 1)
pad.event(C.EV_ABS, C.ABS_Y, 32767)
pad.event(C.EV_KEY, C.BTN_TL, 1, now=0)
s.out.clear()
pad.set_desktop(False)
check("into game mode: everything held is let go",
      sorted(s.keys()) == sorted([(C.BTN_LEFT, False), (C.KEY_RIGHT, False), (C.KEY_DOWN, False), (C.KEY_LEFTALT, False)]), s.keys())
s.out.clear()
press(pad, C.BTN_A)
press(pad, C.BTN_X)
pad.event(C.EV_ABS, C.ABS_RX, 32767)
pad.tick(0.0)
pad.tick(0.5)
pad.tick(0.7)   # a long gap: one step is capped at 0.1 s, so no jump
check("game mode sends nothing", s.out == [] and not pad.busy(), s.out)
pad.set_desktop(True)
pad.event(C.EV_ABS, C.ABS_RX, 32767)
for i in range(51):
    pad.tick(1.0 + i * 0.01)
check("back in desktop mode the pointer moves again, from a fresh start",
      500 <= s.rel_sum(C.REL_X) <= 620, s.rel_sum(C.REL_X))

# -- the mode rule
for setting, game, want in [("auto", False, "desktop"), ("auto", True, "game"),
                            ("desktop", True, "desktop"), ("game", False, "game"), ("odd", True, "desktop")]:
    check(f"mode: {setting} with{'' if game else 'out'} a game in front -> {want}", C.mode(setting, game) == want)

# -- the pad pick, on a made-up /sys
root = tempfile.mkdtemp()


def usb(port, vendor, product, removable, event):
    d = os.path.join(root, "devices/pci0000:00/usb1", port)
    os.makedirs(os.path.join(d, f"{port}:1.0/input/input{event}/{'event' + str(event)}"))
    for f, v in (("idVendor", vendor), ("idProduct", product), ("removable", removable)):
        open(os.path.join(d, f), "w").write(v + "\n")
    os.makedirs(os.path.join(root, "class/input", f"event{event}"), exist_ok=True)
    os.symlink(os.path.join(d, f"{port}:1.0/input/input{event}"),
               os.path.join(root, "class/input", f"event{event}", "device"))

usb("1-2", "045e", "028e", "fixed", 8)          # the Ally's own pad
usb("1-7", "045e", "028e", "removable", 20)     # an Xbox 360 pad plugged in
usb("1-3", "0b05", "1abe", "fixed", 5)          # the N-KEY device
check("pad pick: only the Ally's own pad", C.pads(root) == ["/dev/input/event8"], C.pads(root))
check("pad pick: none on a PC without one", C.pads(tempfile.mkdtemp()) == [])

os.makedirs(os.path.join(root, "class/dmi/id"))
open(os.path.join(root, "class/dmi/id/product_name"), "w").write("ROG Ally RC71L_RC71L\n")
check("is_ally on the Ally", C.is_ally(root))
open(os.path.join(root, "class/dmi/id/product_name"), "w").write("ThinkPad T14\n")
check("not on a ThinkPad", not C.is_ally(root))

print("ALL PASSED" if not failed else f"{failed} FAILED")
sys.exit(1 if failed else 0)
