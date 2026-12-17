#!/usr/bin/python3
# Tests the handheld helper (spec 021) against a made-up Ally driver: the
# asus-armoury firmware attributes, the asus_custom_fan_curve hwmon, cpufreq
# boost and a charger, plus a fake powerprofilesctl.
# Prints PASS/FAIL lines; exit 1 on any failure.
#   handheld.py [SCRIPT]
import json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    HERE, "../packages/handheld/usr/lib/beslintu/handheld/handheld")
failed = 0
# name: (min, max, default), as the RC71L's driver gives them (read on the
# Ally, 2026-12-14). It shows only the range of the power source in use and
# puts the limits back to its defaults when the charger changes.
RANGES = {
    True: {"ppt_pl1_spl": (7, 30, 30), "ppt_pl2_sppt": (15, 43, 43), "ppt_pl3_fppt": (15, 53, 53)},
    False: {"ppt_pl1_spl": (7, 25, 15), "ppt_pl2_sppt": (15, 30, 20), "ppt_pl3_fppt": (15, 35, 25)},
}


def check(name, ok, detail=""):
    global failed
    print(("PASS  " if ok else "FAIL  ") + name + (f"  ({detail})" if detail and not ok else ""))
    failed += not ok


def put(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write(f"{text}\n")


def get(path):
    return open(path).read().strip()


class Ally:
    """A temporary root that looks like the Ally to the helper."""
    def __init__(self, plugged=True, fan=True, armoury=True, boot="boot-a"):
        self.root = tempfile.mkdtemp()
        r = self.root
        self.armoury = armoury
        if armoury:
            a = f"{r}/sys/class/firmware-attributes/asus-armoury/attributes/apu_mem"
            put(f"{a}/current_value", 3); put(f"{a}/possible_values", "0;1;2;3;4;5;6;7;8")
        if fan:
            h = f"{r}/sys/class/hwmon/hwmon7"
            put(f"{h}/name", "asus_custom_fan_curve")
            for f in (1, 2):
                put(f"{h}/pwm{f}_enable", 2)
                for p in range(1, 9):
                    put(f"{h}/pwm{f}_auto_point{p}_temp", 30 + 8 * p)
                    put(f"{h}/pwm{f}_auto_point{p}_pwm", 30 * p)
        put(f"{r}/sys/class/hwmon/hwmon0/name", "k10temp")
        put(f"{r}/sys/devices/system/cpu/cpufreq/boost", 1)
        put(f"{r}/sys/class/power_supply/ADP1/type", "Mains")
        put(f"{r}/sys/class/power_supply/BAT0/type", "Battery")
        self.plug(plugged)
        put(f"{r}/proc/sys/kernel/random/boot_id", boot)
        put(f"{r}/profile", "balanced")
        ppc = f"{r}/powerprofilesctl"
        open(ppc, "w").write(f"#!/bin/sh\nP={r}/profile\n"
                             '[ "$1" = get ] && exec cat "$P"\n'
                             '[ "$1" = set ] && { echo "$2" > "$P"; echo "$2" >> "$P.log"; exit 0; }\nexit 1\n')
        os.chmod(ppc, 0o755)

    def plug(self, on):
        put(f"{self.root}/sys/class/power_supply/ADP1/online", 1 if on else 0)
        if self.armoury:
            for n, (lo, hi, d) in RANGES[on].items():
                a = f"{self.root}/sys/class/firmware-attributes/asus-armoury/attributes/{n}"
                put(f"{a}/current_value", d); put(f"{a}/min_value", lo)
                put(f"{a}/max_value", hi); put(f"{a}/default_value", d)

    def run(self, *args, ok=True):
        env = dict(os.environ, BESLINTU_SYS=f"{self.root}/sys", BESLINTU_PROC=f"{self.root}/proc",
                   BESLINTU_HANDHELD_STATE=f"{self.root}/state", BESLINTU_HANDHELD_RUN=f"{self.root}/run",
                   BESLINTU_POWERPROFILESCTL=f"{self.root}/powerprofilesctl")
        p = subprocess.run([sys.executable, SCRIPT, *args], env=env, capture_output=True, text=True)
        if ok and p.returncode:
            print(p.stdout, p.stderr)
        return p

    def attr(self, n):
        return int(get(f"{self.root}/sys/class/firmware-attributes/asus-armoury/attributes/{n}/current_value"))

    def fan(self, f=1):
        h = f"{self.root}/sys/class/hwmon/hwmon7"
        return (int(get(f"{h}/pwm{f}_enable")),
                [(int(get(f"{h}/pwm{f}_auto_point{p}_temp")), int(get(f"{h}/pwm{f}_auto_point{p}_pwm")))
                 for p in range(1, 9)])

    def status(self):
        return json.load(open(f"{self.root}/run/status.json"))

    def profile(self):
        return get(f"{self.root}/profile")


# --- status on a fresh Ally ---------------------------------------------------
a = Ally()
p = a.run("status")
s = json.loads(p.stdout)
check("status: available, not manual, plugged in", s["available"] and not s["manual"] and s["power_source"] == "plugged", s)
check("status: limit range from the driver (7-30 W)", (s["limit"]["min"], s["limit"]["max"]) == (7, 30), s["limit"])
check("status: fan curve available, firmware in charge", s["fan_curve_available"] and s["fan"] == "firmware", s)
check("status: boost on", s["boost"] is True, s)
check("status: the default fan curve, for Reset", s["fan_curve_default"] == [[30, 10], [45, 15], [55, 25], [62, 35], [68, 45], [74, 60], [80, 80], [85, 100]], s)
check("status: GPU memory choices and current", s["gpu_memory"]["choices"] == ["0", "1", "2", "3", "4", "5", "6", "7", "8"]
      and s["gpu_memory"]["current"] == "3" and s["gpu_memory"]["pending"] is None, s["gpu_memory"])
check("status file written for the menu, readable by all", os.stat(f"{a.root}/run/status.json").st_mode & 0o004 != 0)

# --- limits are kept, applied only in Manual -----------------------------------
a.run("limit", "plugged", "28"); a.run("limit", "battery", "12")
check("limit outside Manual: driver untouched", a.attr("ppt_pl1_spl") == 30)
check("limit outside Manual: profile untouched", a.profile() == "balanced")

# --- Manual on: performance profile, plugged-in limit, custom fan curve -------
a.run("manual", "on")
check("manual on: performance profile", a.profile() == "performance")
check("manual on, plugged in: SPL = 28 W", a.attr("ppt_pl1_spl") == 28)
check("manual on: SPPT and FPPT keep the driver's ratios, clamped",
      (a.attr("ppt_pl2_sppt"), a.attr("ppt_pl3_fppt")) == (40, 49),
      (a.attr("ppt_pl2_sppt"), a.attr("ppt_pl3_fppt")))
en, pts = a.fan(1)
check("manual on: custom fan curve on for every fan", en == 1 and a.fan(2)[0] == 1)
check("manual on: fan at full speed by 85 C", any(t <= 85 and pw == 255 for t, pw in pts), pts)
check("manual on: status says manual and custom fan", a.status()["manual"] and a.status()["fan"] == "custom")

# --- charger pulled: reapply puts the battery limit on ------------------------
a.plug(False); a.run("reapply")
check("unplugged + reapply: SPL = 12 W", a.attr("ppt_pl1_spl") == 12)
check("unplugged: SPPT and FPPT at least their minimum",
      a.attr("ppt_pl2_sppt") >= 15 and a.attr("ppt_pl3_fppt") >= 15)
check("status: on battery", a.status()["power_source"] == "battery")

# --- clamping ------------------------------------------------------------------
a.run("limit", "battery", "2")
check("limit below the driver's minimum is clamped to 7 W", a.attr("ppt_pl1_spl") == 7)
a.run("limit", "battery", "99")
check("battery limit above the driver's battery maximum is clamped to 25 W", a.attr("ppt_pl1_spl") == 25)
check("status shows the clamped battery limit", a.status()["limit"]["battery"] == 25)

# --- each power source has its own range ---------------------------------------
# The driver shows only the range of the source in use: plugged in 7-30 W,
# on battery 7-25 W. A plugged-in limit set on battery must not be cut to 25.
a.run("limit", "plugged", "30")
check("plugged-in limit set on battery keeps 30 W (the plugged-in maximum)", a.status()["limit"]["plugged"] == 30, a.status()["limit"])
check("status: both ranges once both were seen",
      a.status()["limit"]["range"] == {"battery": [7, 25], "plugged": [7, 30]}, a.status()["limit"])
a.plug(True); a.run("reapply")
check("charger in + reapply: SPL = 30 W", a.attr("ppt_pl1_spl") == 30)
d = Ally(plugged=False)
d.run("limit", "plugged", "40")
check("plugged-in range not seen yet: the limit is kept for now", d.status()["limit"]["plugged"] == 40, d.status()["limit"])
check("status: a range not seen yet is null", d.status()["limit"]["range"] == {"battery": [7, 25], "plugged": None}, d.status()["limit"])
d.run("manual", "on"); d.plug(True); d.run("reapply")
check("then plugged in: applied within the driver's range (30 W)", d.attr("ppt_pl1_spl") == 30)
check("then plugged in: the kept limit is clamped to the range now seen", d.status()["limit"]["plugged"] == 30, d.status()["limit"])
a.plug(False); a.run("reapply")

# --- fan curve: unsafe curves are made safe ------------------------------------
a.run("fan-curve", "30:10,50:20,70:30,80:40")
en, pts = a.fan(1)
check("a 4-point curve becomes the driver's 8 points", len(pts) == 8)
check("temperatures and speeds never go down", all(pts[i][0] < pts[i + 1][0] and pts[i][1] <= pts[i + 1][1] for i in range(7)), pts)
check("a curve that never reaches 100 % reaches it by 85 C", any(t <= 85 and pw == 255 for t, pw in pts), pts)
a.run("fan-curve", "30:90,50:20,90:100")
en, pts = a.fan(1)
check("a falling curve is raised, not lowered", pts[0][1] == round(0.9 * 255) and all(pw >= pts[0][1] for _, pw in pts), pts)
check("no point above 85 C below full speed", all(pw == 255 for t, pw in pts if t >= 85), pts)

# --- a failing curve write puts the firmware curve back ------------------------
b = Ally()
os.chmod(f"{b.root}/sys/class/hwmon/hwmon7/pwm1_auto_point3_pwm", 0o444)
os.chmod(f"{b.root}/sys/class/hwmon/hwmon7", 0o555)
r = b.run("manual", "on", ok=False)
if os.geteuid() == 0:
    check("(skipped: root can write read-only files)", True)
else:
    check("curve write fails: firmware curve stays on", b.fan(1)[0] == 2 and b.status()["fan"] == "firmware", b.fan(1)[0])
    check("curve write fails: limits still set, Manual still on", b.attr("ppt_pl1_spl") == 25 and b.status()["manual"])
os.chmod(f"{b.root}/sys/class/hwmon/hwmon7", 0o755)

# --- Manual off: firmware curve, profile back ----------------------------------
a.run("manual", "off")
check("manual off: firmware fan curve back", a.fan(1)[0] == 2 and a.fan(2)[0] == 2)
check("manual off: the profile from before Manual is back", a.profile() == "balanced")
check("manual off: status not manual", not a.status()["manual"])
check("manual off: the firmware's own limits back (the driver's battery defaults, 15/20/25)",
      (a.attr("ppt_pl1_spl"), a.attr("ppt_pl2_sppt"), a.attr("ppt_pl3_fppt")) == (15, 20, 25),
      (a.attr("ppt_pl1_spl"), a.attr("ppt_pl2_sppt"), a.attr("ppt_pl3_fppt")))
e = Ally(); e.run("manual", "on"); e.run("manual", "off")
check("manual off plugged in: 30/43/53 back", (e.attr("ppt_pl1_spl"), e.attr("ppt_pl2_sppt"), e.attr("ppt_pl3_fppt")) == (30, 43, 53))
d = Ally(); d.run("limit", "plugged", "12"); d.run("manual", "off")
check("manual off when it wasn't on: limits untouched", d.attr("ppt_pl1_spl") == 30)
c = Ally(); c.run("manual", "on"); put(f"{c.root}/profile", "power-saver"); c.run("manual", "off")
check("manual off after a GNOME mode was chosen: that mode stays", c.profile() == "power-saver")

# --- reapply outside Manual does nothing to limits or fans ---------------------
a.plug(True)   # the driver puts its own defaults back
before = (a.attr("ppt_pl1_spl"), a.fan(1), a.profile())
a.run("reapply")
check("reapply outside Manual: limits, fans and profile untouched", (a.attr("ppt_pl1_spl"), a.fan(1), a.profile()) == before)

# --- boost is kept and reapplied ----------------------------------------------
a.run("boost", "off")
check("boost off written", get(f"{a.root}/sys/devices/system/cpu/cpufreq/boost") == "0")
put(f"{a.root}/sys/devices/system/cpu/cpufreq/boost", 1); a.run("reapply")
check("boost off survives reapply (after sleep, at boot)", get(f"{a.root}/sys/devices/system/cpu/cpufreq/boost") == "0")
check("status: boost off", a.status()["boost"] is False)

# --- GPU memory: pending until the next boot -----------------------------------
a.run("gpu-memory", "6")
check("GPU memory written to the driver", a.attr("apu_mem") == 6)
check("status: GPU memory pending until restart", a.status()["gpu_memory"]["pending"] == "6")
put(f"{a.root}/proc/sys/kernel/random/boot_id", "boot-b"); a.run("status")
check("after a restart nothing is pending", a.status()["gpu_memory"]["pending"] is None)
r = a.run("gpu-memory", "64", ok=False)
check("a GPU memory size the driver doesn't offer is refused", r.returncode != 0 and a.attr("apu_mem") == 6)

# --- bad input -------------------------------------------------------------------
for args in (("limit", "both", "10"), ("limit", "battery", "x"), ("fan-curve", "hot"), ("manual", "maybe"), ("boost",), ()):
    r = a.run(*args, ok=False)
    check(f"refused: handheld {' '.join(args) or '(nothing)'}", r.returncode == 2)

# --- profiles (spec 027): named sets of Manual's settings -------------------------
q = Ally(plugged=False)
check("profiles: none on a new Ally", q.run("status").returncode == 0 and q.status()["profiles"] == [] and q.status()["profile"] is None, q.status())
q.run("limit", "battery", "10"); q.run("fan-curve", "30:0,60:40,85:100"); q.run("boost", "off")
check("profile save: the current values under a name, chosen", q.run("profile", "save", "Quiet couch").returncode == 0
      and q.status()["profiles"] == ["Quiet couch"] and q.status()["profile"] == "Quiet couch", q.status())
q.run("profile", "save", "Max FPS")
q.run("limit", "battery", "25"); q.run("limit", "plugged", "30"); q.run("fan-curve", "30:40,85:100"); q.run("boost", "on")
saved = json.load(open(f"{q.root}/state/state.json"))["profiles"]
check("a change while a profile is chosen goes into it", saved["Max FPS"]["limit"] == {"battery": 25, "plugged": 30}
      and saved["Max FPS"]["boost"] is True and saved["Quiet couch"]["limit"]["battery"] == 10, saved)
q.run("profile", "use", "Quiet couch")
check("profile use: its limits, fan curve and boost apply, Manual on",
      q.status()["manual"] and q.attr("ppt_pl1_spl") == 10 and q.fan(1)[0] == 1 and q.fan(1)[1][0][1] == 0
      and get(f"{q.root}/sys/devices/system/cpu/cpufreq/boost") == "0" and q.profile() == "performance"
      and q.status()["profile"] == "Quiet couch", (q.status(), q.attr("ppt_pl1_spl"), q.fan(1)))
check("profile use: the plain values follow it", q.status()["limit"]["battery"] == 10 and q.status()["boost"] is False, q.status())
q.run("limit", "battery", "25"); q.run("reapply")
check("reapply puts the chosen profile back (at boot, after sleep)", q.attr("ppt_pl1_spl") == 25)
q.run("profile", "rename", "Quiet couch", "Couch")
check("profile rename: kept, still chosen", q.status()["profiles"] == ["Couch", "Max FPS"] and q.status()["profile"] == "Couch", q.status())
q.run("profile", "delete", "Couch")
check("profile delete of the chosen one: Manual stays on with its values, no profile",
      q.status()["profiles"] == ["Max FPS"] and q.status()["profile"] is None and q.status()["manual"] and q.attr("ppt_pl1_spl") == 25, q.status())
q.run("limit", "battery", "12")
check("with no profile chosen, a change goes into none", json.load(open(f"{q.root}/state/state.json"))["profiles"]["Max FPS"]["limit"]["battery"] == 25)
q.run("profile", "use", "Max FPS"); q.run("manual", "off")
check("manual off: the profile is kept for next time", q.status()["profile"] == "Max FPS" and not q.status()["manual"], q.status())
for i in range(9):
    q.run("profile", "save", f"P{i}")
for args, why in ((("profile", "save", "P10"), "an 11th profile"), (("profile", "save", "P1"), "a name in use"),
                  (("profile", "save", ""), "an empty name"), (("profile", "save", "x" * 33), "a name over 32 characters"),
                  (("profile", "save", "a\nb"), "a control character"), (("profile", "use", "Nope"), "using one that isn't there"),
                  (("profile", "rename", "P1", "P2"), "renaming onto another"), (("profile", "delete", "Nope"), "deleting one that isn't there")):
    r = q.run(*args, ok=False)
    check(f"profiles refuse {why}", r.returncode == 2, r.stderr)
check("profiles: the refusals changed nothing", len(q.status()["profiles"]) == 10, q.status()["profiles"])

# --- not an Ally: harmless -------------------------------------------------------
n = Ally(fan=False, armoury=False)
s = json.loads(n.run("status").stdout)
check("no driver: status says unavailable", not s["available"] and not s["fan_curve_available"])
r = n.run("manual", "on", ok=False)
check("no driver: manual on refused, profile untouched", r.returncode != 0 and n.profile() == "balanced")
check("no driver: reapply does nothing and succeeds", n.run("reapply").returncode == 0)

print("ALL PASSED" if not failed else f"{failed} FAILED")
sys.exit(1 if failed else 0)
