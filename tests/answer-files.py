#!/usr/bin/env python3
"""Checks the answer files: python3 answer-files.py VENTOY_DIR ISO_ANSWER_FILE.
Prints PASS/FAIL lines."""
import glob, os, re, subprocess, sys, yaml
EXPECT = {  # file: (channel, extra packages)
    "beslintu-main.yaml": ("stable", ""),
    "beslintu-dev.yaml": ("testing", "beslintu-portable"),
    "autoinstall.yaml": ("stable", ""),  # installer ISO (iso/)
}
VENTOY = {"beslintu-main.yaml", "beslintu-dev.yaml"}
fail = False
def check(ok, what):
    global fail
    print(("  \033[32mPASS\033[0m " if ok else "  \033[31mFAIL\033[0m ") + what)
    fail |= not ok
d, iso_file = sys.argv[1], sys.argv[2]
check(sorted(os.listdir(d)) == sorted(VENTOY), "Ventoy: exactly the family and dev-disk answer files")
paths = {n: os.path.join(d, n) for n in VENTOY}
paths["autoinstall.yaml"] = iso_file
for name, (channel, extra) in EXPECT.items():
    text = open(paths[name]).read()
    try:
        a = yaml.safe_load(text)["autoinstall"]
    except Exception as e:
        check(False, f"{name}: parses as YAML ({e})"); continue
    check(text.startswith("#cloud-config\n") and re.search(r"^autoinstall:", text, re.M) is not None,
          f"{name}: cloud-config with a top-level autoinstall key (what Ventoy expects)")
    check(sorted(a.get("interactive-sections", [])) == ["identity", "keyboard", "locale", "network", "storage"],
          f"{name}: asks for language, keyboard, network, disk and user only")
    check("identity" not in a and "storage" not in a, f"{name}: no preset user or disk layout")
    check(a.get("drivers") == {"install": True} and a.get("timezone") == "geoip",
          f"{name}: third-party drivers on, timezone from location")
    data = yaml.safe_dump(a)  # comments dropped
    check(not re.search(r"passw|\$6\$|\$y\$|ssh_authorized|token", data, re.I), f"{name}: no stored password or secret")
    late = "\n".join(a.get("late-commands", []))
    check(f"CHANNEL={channel}\n" in late and f'EXTRA="{extra}"\n' in late,
          f"{name}: bootstrap on {channel}" + (f" plus {extra}" if extra else ""))
    check("https://darkbepo.github.io/beslintu/bootstrap.sh" in late, f"{name}: uses the published bootstrap")
    check(subprocess.run(["sh", "-n"], input=late, text=True).returncode == 0, f"{name}: late command is valid shell")
    m = re.search(r"<<'END'\n(#!/bin/sh\n.*?)\nEND\n", late, re.S)
    check(m is not None and subprocess.run(["sh", "-n"], input=m.group(1), text=True).returncode == 0,
          f"{name}: first-boot script is valid shell")
    check("geoip.ubuntu.com/lookup" in late and "/etc/localtime" in late,
          f"{name}: sets the timezone from the location (the installer leaves UTC)")
    check(late.rstrip().endswith("|| true"), f"{name}: Beslintu setup never fails the installation")
    if name == "autoinstall.yaml":
        first = a.get("late-commands", [""])[0]
        check("/cdrom/beslintu/*.deb" in first and "CHANNEL=stable" in first and first.rstrip().endswith("rm -rf /target/var/tmp/beslintu-iso")
              and "|| true" in first, f"{name}: installs Beslintu's packages from the ISO first, never failing")
        check("${Recommends}" in late, f"{name}: first boot adds the Recommends an offline install skipped")
sys.exit(1 if fail else 0)
