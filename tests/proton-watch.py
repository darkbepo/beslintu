#!/usr/bin/python3
# Tests proton-watch (spec 026 ticket 04) against local stand-ins: a GE repo
# with release tags, its releases feed and a wine submodule entry, and a Wine
# repo where only some versions touch the Wayland driver. No network.
# Prints PASS/FAIL lines; exit 1 on any failure.
#   proton-watch.py [SCRIPT]
import json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    HERE, "../packages/portable/usr/lib/beslintu/proton-watch")
root = tempfile.mkdtemp(prefix="proton-watch-test.")
failed = 0
ENV = dict(os.environ, GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@t", GIT_COMMITTER_NAME="t",
           GIT_COMMITTER_EMAIL="t@t", GIT_CONFIG_GLOBAL="/dev/null")


def check(name, ok, detail=""):
    global failed
    print(("PASS  " if ok else "FAIL  ") + name + ("" if ok else f"\n      {detail}"))
    failed += not ok


def git(repo, *args):
    return subprocess.run(["git", "-C", repo, *args], capture_output=True, text=True, check=True, env=ENV).stdout.strip()


def repo(name):
    d = os.path.join(root, name)
    subprocess.run(["git", "init", "-q", d], check=True, env=ENV)
    git(d, "config", "uploadpack.allowFilter", "true")
    git(d, "config", "uploadpack.allowAnySHA1InWant", "true")
    return d


def commit(d, files, msg="c"):
    for path, text in files.items():
        os.makedirs(os.path.dirname(os.path.join(d, path)) or d, exist_ok=True)
        open(os.path.join(d, path), "w").write(text)
    git(d, "add", "-A")
    git(d, "commit", "-q", "-m", msg)
    return git(d, "rev-parse", "HEAD")


# Wine: v1, then a change elsewhere, then a Wayland driver change.
wine = repo("wine")
w1 = commit(wine, {"dlls/winewayland.drv/window.c": "v1", "dlls/user32/x.c": "1"})
w2 = commit(wine, {"dlls/user32/x.c": "2"})
w3 = commit(wine, {"dlls/winewayland.drv/window.c": "v2"})

ge = repo("ge")
releases = []


def release(tag, wine_commit, files=None):
    """A GE release: its files, the wine submodule at wine_commit, a tag."""
    commit(ge, files or {"README.md": tag})
    git(ge, "update-index", "--add", "--cacheinfo", f"160000,{wine_commit},wine")
    git(ge, "commit", "-q", "-m", tag)
    git(ge, "tag", tag)
    releases.insert(0, tag)


def feed_newest_first():
    entries = "".join(
        f'<entry><updated>2026-12-{10 + len(releases) - i:02d}T10:00:00Z</updated>'
        f'<link rel="alternate" type="text/html" href="https://github.com/GE/releases/tag/{t}"/>'
        f'<content type="html">&lt;p&gt;Notes for {t}&lt;/p&gt;</content></entry>'
        for i, t in enumerate(releases))
    open(os.path.join(ge, "releases.atom"), "w").write(f"<feed>{entries}</feed>")


def watch(pinned, ge_url=None):
    m = os.path.join(root, "manifest")
    if pinned:
        open(m, "w").write(f"# test\ntag {pinned}\nx86_64-unix/winewayland.so a b\n")
    elif os.path.exists(m):
        os.remove(m)
    feed_newest_first()
    env = dict(ENV, BESLINTU_GE_REPO=ge_url or "file://" + ge, BESLINTU_WINE_REPO="file://" + wine,
               BESLINTU_PROTON_FIX_MANIFEST=m, XDG_CACHE_HOME=os.path.join(root, "cache"))
    out = subprocess.run([SCRIPT], capture_output=True, text=True, env=env, timeout=120)
    try:
        return json.loads(out.stdout)
    except ValueError:
        return {"stdout": out.stdout, "stderr": out.stderr}


release("GE-Proton11-1", w1)
r = watch("GE-Proton11-1")
check("pinned is the newest: no dot", r.get("level") == "ok" and r.get("behind") == 0, r)

release("GE-Proton11-2", w2)
r = watch("GE-Proton11-1")
check("one newer release, Wine changed but not its Wayland driver: no dot",
      r.get("level") == "ok" and r.get("behind") == 1 and r.get("newest") == "GE-Proton11-2", r)
check("the newer release is listed with its notes and link",
      [x["tag"] for x in r.get("releases", [])] == ["GE-Proton11-2"]
      and r["releases"][0]["notes"] == "Notes for GE-Proton11-2"
      and r["releases"][0]["url"].endswith("/tag/GE-Proton11-2"), r)

release("GE-Proton11-3", w2)
release("GE-Proton11-4", w2)
r = watch("GE-Proton11-1")
check("3 releases behind, nothing Wayland: amber", r.get("level") == "amber"
      and r.get("reasons") == ["3 GE releases behind"], r)

release("GE-Proton11-5", w3)
r = watch("GE-Proton11-4")
check("Wine's Wayland driver changed: red", r.get("level") == "red"
      and r.get("reasons") == ["Wine's Wayland driver changed, where the fix lives"], r)

release("GE-Proton11-6", w3, {"patches/wine-hotfixes/wine-wayland/0001-fix.patch": "x"})
r = watch("GE-Proton11-5")
check("GE's own Wayland patches changed: red", r.get("level") == "red"
      and r.get("reasons") == ["GE's Wayland patches changed (1 file)"], r)

release("GE-Proton12-1", w3)
r = watch("GE-Proton11-6")
check("a new Proton base: red", r.get("level") == "red" and r.get("reasons") == ["A new Proton base: GE-Proton12-1"], r)

r = watch("GE-Proton11-6", ge_url="file://" + os.path.join(root, "nowhere"))
check("offline: grey, with the last answer kept", r.get("level") == "red" and r.get("error", "").startswith("Couldn't check")
      and r.get("newest") == "GE-Proton12-1", r)

r = watch(None)
check("no pinned Proton (no fix manifest): grey, says why", r.get("level") == "unknown"
      and "no fix manifest" in r.get("error", ""), r)

subprocess.run(["rm", "-rf", root])
sys.exit(1 if failed else 0)
