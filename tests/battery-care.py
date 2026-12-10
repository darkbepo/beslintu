#!/usr/bin/python3
# Tests /usr/lib/beslintu/battery-care against a fake UPower on a private bus
# (used as the system bus). Prints PASS/FAIL lines; exit 1 on any failure.
#   battery-care.py [SCRIPT]
import os, subprocess, sys, tempfile, threading
from gi.repository import Gio, GLib

SCRIPT = sys.argv[1] if len(sys.argv) > 1 else "/usr/lib/beslintu/battery-care"
XML = """<node>
 <interface name="org.freedesktop.UPower">
  <method name="EnumerateDevices"><arg type="ao" direction="out"/></method>
 </interface>
 <interface name="org.freedesktop.UPower.Device">
  <method name="EnableChargeThreshold"><arg type="b" direction="in"/></method>
  <property name="Type" type="u" access="read"/>
  <property name="NativePath" type="s" access="read"/>
  <property name="Model" type="s" access="read"/>
  <property name="Serial" type="s" access="read"/>
  <property name="ChargeThresholdSupported" type="b" access="read"/>
  <property name="ChargeThresholdEnabled" type="b" access="read"/>
 </interface>
</node>"""
NODE = Gio.DBusNodeInfo.new_for_xml(XML)
ROOT = "/org/freedesktop/UPower"
devices = {}   # path -> dict of properties (+ "fail")
calls = []     # paths EnableChargeThreshold was called on

def call(conn, sender, path, iface, method, params, inv):
    if method == "EnumerateDevices":
        inv.return_value(GLib.Variant("(ao)", (sorted(devices),)))
    elif method == "EnableChargeThreshold":
        calls.append(path)
        d = devices[path]
        if d.get("fail"):
            inv.return_dbus_error("org.freedesktop.UPower.GeneralError", "not now")
        else:
            d["ChargeThresholdEnabled"] = params.unpack()[0]
            inv.return_value(None)

TYPES = {"Type": "u", "NativePath": "s", "Model": "s", "Serial": "s",
         "ChargeThresholdSupported": "b", "ChargeThresholdEnabled": "b"}
def getprop(conn, sender, path, iface, prop):
    return GLib.Variant(TYPES[prop], devices[path][prop])

bus = subprocess.Popen(["dbus-daemon", "--session", "--nofork", "--print-address"],
                       stdout=subprocess.PIPE, text=True)
addr = bus.stdout.readline().strip()
conn = Gio.DBusConnection.new_for_address_sync(
    addr, Gio.DBusConnectionFlags.AUTHENTICATION_CLIENT | Gio.DBusConnectionFlags.MESSAGE_BUS_CONNECTION, None, None)
registered = set()
def add(name, **p):
    path = f"{ROOT}/devices/{name}"
    devices[path] = dict(Type=2, NativePath=name, Model="M1", Serial=name + "-1",
                         ChargeThresholdSupported=True, ChargeThresholdEnabled=False) | p
    if path not in registered:
        conn.register_object(path, NODE.interfaces[1], call, getprop, None)
        registered.add(path)
    return path
conn.register_object(ROOT, NODE.interfaces[0], call, None, None)
Gio.bus_own_name_on_connection(conn, "org.freedesktop.UPower", 0, None, None)
loop = GLib.MainLoop()
threading.Thread(target=loop.run, daemon=True).start()

state = tempfile.mkdtemp()
env = dict(os.environ, DBUS_SYSTEM_BUS_ADDRESS=addr, BESLINTU_BATTERY_STATE=state)
def run():
    calls.clear()
    return subprocess.run(["sh", SCRIPT], env=env, capture_output=True, text=True, timeout=60)

failed = 0
def check(desc, ok, out=None):
    global failed
    print(("PASS " if ok else "FAIL ") + desc)
    if not ok:
        failed = 1
        if out is not None: print(out.stdout, out.stderr)

bat0 = add("BAT0")
bat1 = add("BAT1", ChargeThresholdSupported=False)
ac = add("AC", Type=1)
r = run()
check("supported battery: charge limit turned on", calls == [bat0] and devices[bat0]["ChargeThresholdEnabled"] and r.returncode == 0, r)
check("unsupported battery and mains power left alone", bat1 not in calls and ac not in calls, r)
devices[bat0]["ChargeThresholdEnabled"] = False   # the user turns it off in Settings
r = run()
check("turned off by the user: stays off", calls == [] and not devices[bat0]["ChargeThresholdEnabled"], r)
bat2 = add("BAT2", fail=True)
r = run()
check("a battery that refuses now is tried again later", calls == [bat2] and r.returncode == 0, r)
devices[bat2]["fail"] = False
r = run()
check("... and turned on when it works", calls == [bat2] and devices[bat2]["ChargeThresholdEnabled"], r)
bat3 = add("BAT3", ChargeThresholdEnabled=True)
r = run()
check("already on: nothing to call, remembered", calls == [] and len(os.listdir(state)) == 3, r)
devices[bat0]["Serial"] = "BAT0-new"     # a new battery in the same laptop
r = run()
check("a replaced battery gets the limit too", calls == [bat0], r)
r = subprocess.run(["sh", SCRIPT], env=dict(env, DBUS_SYSTEM_BUS_ADDRESS="unix:path=/nonexistent"),
                   capture_output=True, text=True, timeout=60)
check("no UPower: exits 0", r.returncode == 0, r)
loop.quit(); bus.terminate()
sys.exit(failed)
