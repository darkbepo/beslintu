#!/usr/bin/python3 -I
"""tests/games-user-setup.py [SCRIPT]: Heroic's runner from user-setup, on made-up configs."""
import json, os, subprocess, sys, tempfile
SCRIPT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "../packages/games/usr/lib/beslintu/games/user-setup")
t = tempfile.mkdtemp(); tool = os.path.join(t, "Beslintu-Proton"); os.makedirs(tool)
open(os.path.join(tool, "proton"), "w").close()
cfg = os.path.join(t, "heroic", "config.json"); bad = 0
def run(): return subprocess.run([sys.executable, SCRIPT], env=dict(os.environ, HOME=t, BESLINTU_HEROIC_CONFIG=cfg, BESLINTU_PROTON_TOOL=tool), capture_output=True, text=True)
def check(ok, what):
    global bad; print(("ok: " if ok else "FAIL: ") + what); bad |= not ok
def wine(): return json.load(open(cfg))["defaultSettings"]["wineVersion"]
r = run(); check(r.returncode == 0 and wine()["bin"] == tool + "/proton" and wine()["type"] == "proton", "no Heroic config yet: it starts with Beslintu's Proton")
check(json.load(open(cfg))["defaultSettings"]["winePrefix"].endswith("Games/Heroic/Prefixes/shared"), "and Heroic's usual shared prefix")
json.dump({"defaultSettings": {"wineVersion": {"bin": "", "name": "Default Wine - Not Found", "type": "wine"}, "language": "da", "winePrefix": "/x"}, "version": "v0"}, open(cfg, "w"))
r = run(); d = json.load(open(cfg))
check(wine()["name"] == "Beslintu-Proton" and d["defaultSettings"]["language"] == "da" and d["version"] == "v0", "\"Not Found\" replaced, other settings kept")
mine = {"bin": os.path.join(t, "my-wine"), "name": "mine", "type": "wine"}; open(mine["bin"], "w").close()
json.dump({"defaultSettings": {"wineVersion": mine}}, open(cfg, "w")); run()
check(wine() == mine, "a runner the user chose is left alone")
open(cfg, "w").write("{broken"); r = run()
check(r.returncode == 0 and open(cfg).read() == "{broken", "an unreadable config is left alone")
os.remove(os.path.join(tool, "proton")); os.remove(cfg); r = run()
check(r.returncode == 0 and not os.path.exists(cfg), "nothing written before Proton is installed")
sys.exit(bad)
