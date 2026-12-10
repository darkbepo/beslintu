#!/usr/bin/python3
# Tests for beslintu-hardware's scripts (spec 013) with fake /sys trees and a
# fake openrgb. Usage: tests/hardware.py [DIR]  (DIR: the scripts' folder;
# default: the source tree). Prints PASS/FAIL lines, exits 1 on a failure.
import importlib.machinery, importlib.util, os, struct, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
DIR = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../packages/hardware/usr/lib/beslintu/hardware')
FAILED = 0


def check(desc, got, want):
    global FAILED
    if got == want:
        print('PASS  ' + desc)
    else:
        print(f'FAIL  {desc}\n      got  {got!r}\n      want {want!r}')
        FAILED = 1


def load(name):
    path = os.path.join(DIR, name)
    loader = importlib.machinery.SourceFileLoader(name.replace('-', '_'), path)
    spec = importlib.util.spec_from_loader(loader.name, loader)
    mod = importlib.util.module_from_spec(spec)
    loader.exec_module(mod)
    return mod


def dmi_tree(slots):
    """A fake /sys with SMBIOS type 17 entries: slots = [(size_mb, type)]."""
    root = tempfile.mkdtemp()
    for i, (size, mtype) in enumerate(slots):
        d = os.path.join(root, f'firmware/dmi/entries/17-{i}')
        os.makedirs(d)
        raw = bytearray(0x28)
        raw[0], raw[1] = 17, 0x28
        struct.pack_into('<H', raw, 0x0C, size)
        raw[0x12] = mtype
        with open(os.path.join(d, 'raw'), 'wb') as f:
            f.write(raw)
    return root


# --- RAM type: RAM lighting (i2c-dev) only on DDR4 ---------------------------
ram = load('ram-rgb-setup')
DDR4, DDR5, LPDDR4, LPDDR5, UNKNOWN = 0x1A, 0x22, 0x1E, 0x23, 0x02
check('two DDR4 sticks: DDR4', ram.ram_kind(dmi_tree([(16384, DDR4), (16384, DDR4)])), 'ddr4')
check('DDR4 with an empty slot: DDR4', ram.ram_kind(dmi_tree([(16384, DDR4), (0, UNKNOWN)])), 'ddr4')
check('an empty slot labelled DDR5 by the firmware is ignored', ram.ram_kind(dmi_tree([(16384, DDR4), (0, DDR5)])), 'ddr4')
check('DDR5: no RAM lighting', ram.ram_kind(dmi_tree([(16384, DDR5), (16384, DDR5)])), 'ddr5')
check('LPDDR5 (soldered) counts as DDR5', ram.ram_kind(dmi_tree([(8192, LPDDR5)])), 'ddr5')
check('any DDR5 among DDR4 entries: DDR5 wins (safe side)', ram.ram_kind(dmi_tree([(16384, DDR4), (16384, DDR5)])), 'ddr5')
check('no table (VM, container): unknown', ram.ram_kind(tempfile.mkdtemp()), None)
check('i2c-dev wanted only on DDR4',
      [ram.want_i2c(k) for k in ('ddr4', 'ddr5', None)], [True, False, False])

# The script end to end: with DDR4 it runs modprobe i2c-dev, else nothing.
def run_ram(slots):
    stub = tempfile.mkdtemp()
    log = os.path.join(stub, 'log')
    with open(os.path.join(stub, 'modprobe'), 'w') as f:
        f.write(f'#!/bin/sh\necho "$*" >> {log}\n')
    os.chmod(os.path.join(stub, 'modprobe'), 0o755)
    env = dict(os.environ, PATH=stub + ':' + os.environ['PATH'], BESLINTU_SYS=dmi_tree(slots))
    r = subprocess.run([os.path.join(DIR, 'ram-rgb-setup')], env=env, capture_output=True, text=True)
    return r.returncode, open(log).read().strip() if os.path.exists(log) else ''
check('boot, DDR4: loads i2c-dev', run_ram([(16384, DDR4)]), (0, 'i2c-dev'))
check('boot, DDR5: loads nothing', run_ram([(16384, DDR5)]), (0, ''))

# --- OpenRGB profile "Beslintu" at login and after sleep ---------------------
def run_profile(profile, args=('--once',), fail=False):
    home = tempfile.mkdtemp()
    if profile:
        os.makedirs(os.path.join(home, '.config/OpenRGB'))
        open(os.path.join(home, '.config/OpenRGB/Beslintu.orp'), 'wb').close()
    stub = tempfile.mkdtemp()
    log = os.path.join(stub, 'log')
    with open(os.path.join(stub, 'openrgb'), 'w') as f:
        f.write(f'#!/bin/sh\necho "$*" >> {log}\nexit {1 if fail else 0}\n')
    os.chmod(os.path.join(stub, 'openrgb'), 0o755)
    env = dict(os.environ, PATH=stub + ':' + os.environ['PATH'], HOME=home)
    env.pop('XDG_CONFIG_HOME', None)
    r = subprocess.run([os.path.join(DIR, 'rgb-profile'), *args], env=env, capture_output=True, text=True, timeout=30)
    return r.returncode, open(log).read().strip() if os.path.exists(log) else ''
check('login with a "Beslintu" profile: applied',
      run_profile(True), (0, '--noautoconnect --profile Beslintu.orp'))
check('login without one: OpenRGB not even started', run_profile(False), (0, ''))
check('OpenRGB failing never fails the login', run_profile(True, fail=True)[0], 0)

prof = load('rgb-profile')
check('only waking up reapplies (not going to sleep)',
      [prof.reapply_on(going_to_sleep) for going_to_sleep in (True, False)], [False, True])

sys.exit(FAILED)
