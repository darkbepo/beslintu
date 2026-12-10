#!/usr/bin/python3
# Tests for "Control case fans too…" (spec 013, ticket 05): case-fans (the
# dialogs) and case-fans-install (the root part), with fake apt-get, mokutil,
# modprobe, systemctl and zenity. Nothing real is installed or enrolled.
# Usage: tests/case-fans.py [DIR]  (DIR: the scripts' folder)
import os, subprocess, sys, tempfile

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


def world(vendor, sb=True, enrolled=False, apt_ok=True, have_key=True, zenity=()):
    """A fake machine. zenity: exit codes for each dialog in turn (0 = OK)."""
    t = tempfile.mkdtemp()
    os.makedirs(f'{t}/sys/class/dmi/id')
    open(f'{t}/sys/class/dmi/id/board_vendor', 'w').write(vendor + '\n')
    os.makedirs(f'{t}/mok')
    if have_key:
        open(f'{t}/mok/MOK.der', 'wb').write(b'key')
    os.makedirs(f'{t}/bin')
    log = f'{t}/log'
    fakes = {
        'apt-get': f'echo "apt-get $*" >> {log}; exit {0 if apt_ok else 1}',
        'update-secureboot-policy': f'echo "new-key" >> {log}; printf key > {t}/mok/MOK.der',
        'modprobe': f'echo "modprobe $*" >> {log}',
        'systemctl': f'echo "systemctl $*" >> {log}',
        'mokutil': f'''echo "mokutil $*" >> {log}
case "$1" in
  --sb-state) echo "SecureBoot {'enabled' if sb else 'disabled'}" ;;
  --test-key) echo "{'is already enrolled' if enrolled else 'is not enrolled'}" ;;
  --generate-hash=*) echo '$6$salt$hash' ;;
esac''',
        'zenity': f'''n=$(cat {t}/zn 2>/dev/null || echo 0); echo $((n+1)) > {t}/zn
echo "zenity $1" >> {log}
codes="{' '.join(str(c) for c in zenity)}"; set -- $codes; shift $n 2>/dev/null; exit ${{1:-1}}''',
    }
    for name, body in fakes.items():
        p = f'{t}/bin/{name}'
        open(p, 'w').write('#!/bin/sh\n' + body + '\n')
        os.chmod(p, 0o755)
    env = dict(os.environ, PATH=f'{t}/bin:' + os.environ['PATH'], BESLINTU_SYS=f'{t}/sys',
               BESLINTU_MOK_DIR=f'{t}/mok', BESLINTU_MODULES_LOAD=f'{t}/modules-load.d/beslintu-case-fans.conf',
               BESLINTU_CASE_FANS_ROOT=os.path.join(DIR, 'case-fans-install'))
    return t, env


def install(**kw):
    t, env = world(**kw)
    r = subprocess.run([os.path.join(DIR, 'case-fans-install')], env=env, capture_output=True, text=True, timeout=30)
    log = open(f'{t}/log').read() if os.path.exists(f'{t}/log') else ''
    conf = f'{t}/modules-load.d/beslintu-case-fans.conf'
    return r.stdout.strip().splitlines()[-1] if r.stdout.strip() else '', log, open(conf).read().strip() if os.path.exists(conf) else None


out, log, conf = install(vendor='Gigabyte Technology Co., Ltd.')
check('Gigabyte, Secure Boot on: restart needed', out, 'restart')
check('...installs it87-dkms from the refreshed CoolerControl repo',
      ('coolercontrol.sources' in log.split('apt-get update')[1].split('\n')[0], 'install it87-dkms dkms' in log), (True, True))
check('...loads it87 at every boot', conf, 'it87')
check('...asks the firmware to trust the key with password 1234, no terminal',
      ('mokutil --generate-hash=1234' in log, '--import' in log and '--hash-file' in log), (True, True))
check('...doesn\'t load the unsigned-to-the-firmware driver now', 'modprobe' in log, False)

out, log, conf = install(vendor='Micro-Star International Co., Ltd.', sb=False)
check('MSI, Secure Boot off: nct6687d-dkms, loaded now, fan modes reapplied, no restart',
      (out, conf, 'install nct6687d-dkms' in log, 'modprobe nct6687' in log, 'systemctl restart beslintu-fans.service' in log, '--import' in log),
      ('ready', 'nct6687', True, True, True, False))
out, log, _ = install(vendor='Gigabyte Technology Co., Ltd.', enrolled=True)
check('key already approved (a second Beslintu driver, or done before): no blue screen', (out, '--import' in log), ('ready', False))
out, log, _ = install(vendor='Gigabyte Technology Co., Ltd.', have_key=False)
check('no signing key yet: Ubuntu makes one first', ('new-key' in log, out), (True, 'restart'))
out, log, conf = install(vendor='ASUSTeK COMPUTER INC.')
check('a board that needs no driver: refused, nothing installed', (out.startswith('failed'), 'apt-get' in log, conf), (True, False, None))
out, log, conf = install(vendor='Gigabyte Technology Co., Ltd.', apt_ok=False)
check('install fails: says so, no key request, nothing loaded at boot',
      (out.startswith('failed'), '--import' in log, conf), (True, False, None))


def gui(**kw):
    t, env = world(**kw)
    r = subprocess.run([os.path.join(DIR, 'case-fans')], env=env, capture_output=True, text=True, timeout=30)
    log = open(f'{t}/log').read() if os.path.exists(f'{t}/log') else ''
    return r.returncode, log


rc, log = gui(vendor='Gigabyte Technology Co., Ltd.', zenity=(1,))
check('"Not now": nothing installed', (rc, 'apt-get' in log), (0, False))
rc, log = gui(vendor='Gigabyte Technology Co., Ltd.', zenity=(0, 0))
check('Continue, then "Restart now": steps shown, restarts', ('install it87-dkms' in log, 'systemctl reboot' in log), (True, True))
rc, log = gui(vendor='Gigabyte Technology Co., Ltd.', zenity=(0, 1))
check('Continue, then "Later": no restart', ('install it87-dkms' in log, 'systemctl reboot' in log), (True, False))
rc, log = gui(vendor='Gigabyte Technology Co., Ltd.', zenity=(0, 0), apt_ok=False)
check('failure shown as an error, no restart', ('zenity --error' in log, 'systemctl reboot' in log), (True, False))

sys.exit(FAILED)
