#!/usr/bin/python3 -I
"""tests/games-user-setup.py [SCRIPT]: Heroic's runner and Steam's shortcuts from user-setup, on made-up files."""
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
check(json.load(open(cfg))["defaultSettings"]["winePrefix"] == os.path.join(t, "Games", "Windows"), "and the one Windows folder, ~/Games/Windows")
json.dump({"defaultSettings": {"wineVersion": {"bin": tool + "/proton", "name": "Beslintu-Proton", "type": "proton"},
           "winePrefix": os.path.join(t, "Games", "Heroic", "Prefixes", "shared")}}, open(cfg, "w")); run()
check(json.load(open(cfg))["defaultSettings"]["winePrefix"] == os.path.join(t, "Games", "Windows"), "Beslintu's earlier Heroic folder moves to ~/Games/Windows")
json.dump({"defaultSettings": {"wineVersion": {"bin": tool + "/proton", "name": "Beslintu-Proton", "type": "proton"},
           "winePrefix": "/my/prefix"}}, open(cfg, "w")); run()
check(json.load(open(cfg))["defaultSettings"]["winePrefix"] == "/my/prefix", "a Windows folder the user chose is left alone")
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
apps = os.path.join(t, ".local", "share", "applications"); os.makedirs(apps)
game = "[Desktop Entry]\nName=Slash/Jump\nExec=steam steam://rungameid/3030210\nIcon=steam_icon_3030210\nType=Application\n"
open(os.path.join(apps, "SlashJump.desktop"), "w").write(game)
open(os.path.join(apps, "Mine.desktop"), "w").write(game + "StartupWMClass=mine\n")
other = "[Desktop Entry]\nName=Other\nExec=other\n"; open(os.path.join(apps, "other.desktop"), "w").write(other)
r = subprocess.run([sys.executable, SCRIPT, "--shortcuts"], env=dict(os.environ, HOME=t, BESLINTU_HEROIC_CONFIG=cfg, BESLINTU_PROTON_TOOL=tool), capture_output=True, text=True)
check(r.returncode == 0 and open(os.path.join(apps, "SlashJump.desktop")).read() == game + "StartupWMClass=steam_app_3030210\n", "a Steam shortcut gets its window's class")
check(open(os.path.join(apps, "Mine.desktop")).read().count("StartupWMClass") == 1 and open(os.path.join(apps, "other.desktop")).read() == other, "shortcuts with a class, and others, are left alone")
check(not os.path.exists(cfg), "--shortcuts leaves Heroic's settings alone")
# Heroic's Epic games get app-menu entries tied to their windows.
leg = os.path.join(t, "legendary.json"); gdir = os.path.join(t, "Games", "Demo"); os.makedirs(gdir)
open(os.path.join(gdir, "Demo.exe"), "w").close()
json.dump({"abc123": {"title": "Demo Game", "install_path": gdir, "executable": "Demo.exe", "platform": "Windows"},
           "mac1": {"title": "Mac Game", "install_path": gdir, "executable": "x", "platform": "Mac"}}, open(leg, "w"))
env = dict(os.environ, HOME=t, BESLINTU_HEROIC_CONFIG=cfg, BESLINTU_PROTON_TOOL=tool, BESLINTU_LEGENDARY_INSTALLED=leg,
           BESLINTU_RUN_WINDOWS=os.path.join(os.path.dirname(os.path.abspath(SCRIPT)), "..", "run-windows"))
def sc(): return subprocess.run([sys.executable, SCRIPT, "--shortcuts"], env=env, capture_output=True, text=True)
r = sc(); hm = os.path.join(apps, "beslintu-heroic"); e = os.path.join(hm, "epic-abc123.desktop")
d = open(e).read() if os.path.exists(e) else ""
check(r.returncode == 0 and "Name=Demo Game\n" in d and 'Exec=xdg-open "heroic://launch?appName=abc123&runner=legendary"\n' in d
      and "StartupWMClass=demo.exe\n" in d and os.listdir(hm) == ["epic-abc123.desktop"],
      "an installed Epic game gets an entry, starting it through Heroic, tied to its window; Mac games none")
heroic_own = os.path.join(apps, "Demo Game.desktop")
open(heroic_own, "w").write("[Desktop Entry]\nName=Demo Game\nExec=xdg-open heroic://launch?appName=abc123&runner=legendary\n")
sc()
check(not os.path.exists(e) and "StartupWMClass=demo.exe" in open(heroic_own).read(), "Heroic's own shortcut is used instead when it made one")
os.remove(heroic_own); json.dump({}, open(leg, "w")); sc()
check(not os.listdir(hm), "an uninstalled game's entry goes")

# Scripts > Run in a window (spec 028), for the desktop's right-click menu.
t2 = tempfile.mkdtemp(); target = os.path.join(t2, "run-in-window"); open(target, "w").close()
scripts = os.path.join(t2, "data", "nautilus", "scripts")
def setup(lang):
    e = dict(os.environ, HOME=t2, XDG_DATA_HOME=os.path.join(t2, "data"), LANG=lang, LANGUAGE="", LC_ALL="", LC_MESSAGES="",
             BESLINTU_HEROIC_CONFIG=os.path.join(t2, "h.json"), BESLINTU_PROTON_TOOL=os.path.join(t2, "none"), BESLINTU_RUN_IN_WINDOW=target)
    return subprocess.run([sys.executable, SCRIPT], env=e, capture_output=True, text=True)
r = setup("en_US.UTF-8")
check(r.returncode == 0 and os.readlink(os.path.join(scripts, "Run in a window")) == target, "Run in a window is linked into the Scripts menu")
r = setup("da_DK.UTF-8")
check(sorted(os.listdir(scripts)) == ["Kør i et vindue"] and os.readlink(os.path.join(scripts, "Kør i et vindue")) == target, "in Danish it's Kør i et vindue, the English one goes")
os.remove(os.path.join(scripts, "Kør i et vindue")); open(os.path.join(scripts, "Kør i et vindue"), "w").write("mine")
r = setup("da_DK.UTF-8")
check(open(os.path.join(scripts, "Kør i et vindue")).read() == "mine", "a user's own script of that name is kept")
os.remove(target); os.remove(os.path.join(scripts, "Kør i et vindue")); r = setup("da_DK.UTF-8")
check(r.returncode == 0 and not os.listdir(scripts), "without beslintu-games' script nothing is linked")

# run-in-window: the first .exe or .msi picked runs in a window; anything else says so.
riw = os.path.join(os.path.dirname(os.path.abspath(SCRIPT)), "run-in-window")
fake = os.path.join(t2, "rw"); log = os.path.join(t2, "rw.log")
open(fake, "w").write(f'#!/bin/sh\nprintf "%s|" "$@" > {log}\n'); os.chmod(fake, 0o755)
nb = os.path.join(t2, "bin"); os.makedirs(nb); open(os.path.join(nb, "notify-send"), "w").write(f'#!/bin/sh\necho "$*" > {log}.n\n'); os.chmod(os.path.join(nb, "notify-send"), 0o755)
e = dict(os.environ, BESLINTU_RUN_WINDOWS=fake, PATH=nb + ":" + os.environ["PATH"], LANG="C", LANGUAGE="")
r = subprocess.run([riw, "/d/notes.txt", "/d/My Setup.EXE", "/d/b.msi"], env=e, capture_output=True, text=True)
check(r.returncode == 0 and open(log).read() == "--window|/d/My Setup.EXE|", "run-in-window runs the first Windows program in a window")
r = subprocess.run([riw, "/d/notes.txt"], env=e, capture_output=True, text=True)
check(r.returncode != 0 and "Windows programs" in open(log + ".n").read(), "anything else: one notification, nothing run")
sys.exit(bad)
