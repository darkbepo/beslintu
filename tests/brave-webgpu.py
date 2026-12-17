#!/usr/bin/python3
"""tests/brave-webgpu.py [SCRIPT]: Brave's Vulkan flag from brave-webgpu, on made-up files."""
import json, os, subprocess, sys, tempfile
SCRIPT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "../packages/apps/usr/lib/beslintu/brave-webgpu")
fails = 0
def check(ok, what):
    global fails
    print(("ok: " if ok else "FAIL: ") + what); fails += not ok

def setup(local_state=None, nvidia=False, brave=True):
    t = tempfile.mkdtemp()
    ls = os.path.join(t, ".config", "BraveSoftware", "Brave-Browser", "Local State")
    if local_state is not None:
        os.makedirs(os.path.dirname(ls)); open(ls, "w").write(local_state if isinstance(local_state, str) else json.dumps(local_state))
    brv = os.path.join(t, "brave")
    if brave: open(brv, "w").close()
    nv = os.path.join(t, "nvidia")
    if nvidia: open(nv, "w").close()
    env = {"HOME": t, "PATH": os.environ["PATH"], "BESLINTU_BRAVE": brv, "BESLINTU_NVIDIA": nv}
    return t, ls, env

def run(env):
    return subprocess.run([sys.executable, "-I", SCRIPT], env=env, capture_output=True, text=True).stderr
def flags(ls):
    return json.load(open(ls))["browser"]["enabled_labs_experiments"]

t, ls, env = setup()
run(env)
check(flags(ls) == ["enable-vulkan@1"], "a new user's Brave starts with Vulkan on")
d = {"browser": {"enabled_labs_experiments": ["enable-unsafe-webgpu"], "other": 1}, "profile": {"x": 2}}
t, ls, env = setup(d); run(env); s = json.load(open(ls))
check(s["browser"]["enabled_labs_experiments"] == ["enable-unsafe-webgpu", "enable-vulkan@1"] and s["profile"] == {"x": 2} and s["browser"]["other"] == 1,
      "added to existing flags, other settings kept")
t, ls, env = setup({"browser": {"enabled_labs_experiments": ["enable-vulkan@2"]}}); run(env)
check(flags(ls) == ["enable-vulkan@2"], "Vulkan turned off by the user stays off")
open(ls, "w").write(json.dumps({"browser": {"enabled_labs_experiments": []}})); run(env)
check(flags(ls) == [], "only once: a flag the user resets later stays reset")
t, ls, env = setup(nvidia=True); run(env)
check(not os.path.exists(ls), "NVIDIA's driver: left alone")
t, ls, env = setup(brave=False); run(env)
check(not os.path.exists(ls), "nothing before Brave is installed")
t, ls, env = setup("{broken"); run(env)
check(open(ls).read() == "{broken", "unreadable settings left alone")
sys.exit(1 if fails else 0)
