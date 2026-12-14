#!/usr/bin/python3
# fake-ally-pad.py SYSROOT: a stand-in for the Ally's own controller (spec
# 024) for the headless shell's "controller" scenario. Makes an Xbox 360 pad
# through uinput and a made-up /sys in SYSROOT where it is the fixed
# 045e:028e USB device of a ROG Ally, then writes SYSROOT/ready and waits to
# be killed. Needs python3-evdev and access to /dev/uinput; sends no input.
import os, sys, time
import evdev
from evdev import ecodes as e

root = sys.argv[1]
stick = evdev.AbsInfo(0, -32768, 32767, 16, 128, 0)
pad = evdev.UInput({e.EV_KEY: [e.BTN_A, e.BTN_B, e.BTN_X, e.BTN_Y, e.BTN_TL, e.BTN_TR],
                    e.EV_ABS: [(c, stick) for c in (e.ABS_X, e.ABS_Y, e.ABS_RX, e.ABS_RY)]},
                   name="fake Ally pad", vendor=0x045e, product=0x028e)
for _ in range(50):
    if pad.device and os.path.exists(pad.device.path):
        break
    time.sleep(0.1)
event = os.path.basename(pad.device.path)
usb = os.path.join(root, "devices/usb1/1-2")
os.makedirs(os.path.join(usb, "1-2:1.0/input/input99"))
for f, v in (("idVendor", "045e"), ("idProduct", "028e"), ("removable", "fixed")):
    open(os.path.join(usb, f), "w").write(v + "\n")
os.makedirs(os.path.join(root, "class/input", event))
os.symlink(os.path.join(usb, "1-2:1.0/input/input99"), os.path.join(root, "class/input", event, "device"))
os.makedirs(os.path.join(root, "class/dmi/id"))
open(os.path.join(root, "class/dmi/id/product_name"), "w").write("ROG Ally RC71L_RC71L\n")
open(os.path.join(root, "ready"), "w").write(pad.device.path + "\n")
while True:
    time.sleep(60)
