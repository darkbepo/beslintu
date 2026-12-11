#!/usr/bin/python3
# Tests for the update command (spec 014, ticket 01) with fake apt-get, snap
# and install helper on PATH. Checks what the window and a user see: the
# events, the order of the steps, the counts and the exit code.
# Usage: tests/update-now.py [SCRIPT]  (default: the source tree's command).
import fcntl, os, subprocess, sys, tempfile, threading, time

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../packages/base/usr/lib/beslintu/update-now')
FAILED = 0


def check(desc, got, want):
    global FAILED
    if got == want:
        print('PASS  ' + desc)
    else:
        print(f'FAIL  {desc}\n      got  {got!r}\n      want {want!r}')
        FAILED = 1


FAKE_APT = r'''#!/bin/sh
echo "apt-get $*" >> "$FAKE/calls"
case " $* " in
  *" update "*) echo "Hit:1 http://archive.ubuntu.com/ubuntu resolute InRelease"; exit "${FAKE_UPDATE_RC:-0}" ;;
esac
case " $* " in *" -s "*)
  case " $* " in *" full-upgrade "*) f=sim-full ;; *) f=sim-keep ;; esac
  [ -f "$FAKE/$f" ] && cat "$FAKE/$f"; exit 0 ;;
esac
fd=$(echo "$*" | sed -n 's/.*APT::Status-Fd=\([0-9]*\).*/\1/p')
if [ -n "$fd" ]; then
  eval "echo 'dlstatus:1:50.0:Downloading' >&$fd; echo 'pmstatus:pkg:30.0:Unpacking' >&$fd; echo 'pmstatus:pkg:100.0:Done' >&$fd"
fi
echo "Setting up something ..."
exit "${FAKE_UPGRADE_RC:-0}"
'''
FAKE_SNAP = '''#!/bin/sh
echo "snap $*" >> "$FAKE/calls"
[ -f "$FAKE/snap-out" ] && cat "$FAKE/snap-out" || echo "All snaps up to date." >&2
exit "${FAKE_SNAP_RC:-0}"
'''
FAKE_HELPER = '''#!/bin/sh
echo "helper" >> "$FAKE/calls"
[ -f "$FAKE/helper-out" ] && cat "$FAKE/helper-out"
exit 0
'''


def setup(snap=True, helper=True):
    d = tempfile.mkdtemp()
    os.makedirs(f'{d}/bin')
    files = {'bin/apt-get': FAKE_APT}
    if snap:
        files['bin/snap'] = FAKE_SNAP
    if helper:
        files['vendor-apps'] = FAKE_HELPER
    for name, body in files.items():
        with open(f'{d}/{name}', 'w') as f:
            f.write(body)
        os.chmod(f'{d}/{name}', 0o755)
    for tool in ('cat', 'sed'):       # PATH is only bin/, so the real snap stays out
        os.symlink(f'/usr/bin/{tool}', f'{d}/bin/{tool}')
    open(f'{d}/lock', 'w').close()
    return d


def write(d, name, text):
    with open(f'{d}/{name}', 'w') as f:
        f.write(text)


def run(d, *args, **env):
    e = dict(os.environ, PATH=f'{d}/bin', FAKE=d, BESLINTU_UPDATE_TEST='1',
             BESLINTU_UPDATE_HELPER=f'{d}/vendor-apps', BESLINTU_UPDATE_REBOOT=f'{d}/reboot-required',
             BESLINTU_UPDATE_LOCKS=f'{d}/lock', **env)
    p = subprocess.run([sys.executable, SCRIPT, *args], capture_output=True, text=True, env=e, timeout=60)
    return p.returncode, p.stdout.splitlines()


def kinds(lines, *want):
    return [l for l in lines if l.split(' ', 1)[0] in want]


def calls(d):
    try:
        return open(f'{d}/calls').read().splitlines()
    except FileNotFoundError:
        return []


SIM = 'Inst libfoo [1] (2 Ubuntu:26.04/resolute-updates [amd64])\nInst bar [1] (2 Beslintu [all])\nConf libfoo\n'

# --- Everything up to date ---------------------------------------------------
d = setup()
rc, out = run(d)
check('nothing new: exit 0', rc, 0)
check('nothing new: steps in order apt, helper, snap', kinds(out, 'step'), ['step apt', 'step helper', 'step snap'])
check('nothing new: every step ok with 0, end ok 0', kinds(out, 'result', 'end'),
      ['result apt ok 0', 'result helper ok 0', 'result snap ok 0', 'end ok 0'])
check('nothing new: no real upgrade run (only update and the simulation)',
      [c for c in calls(d) if c.startswith('apt-get') and ' -s ' not in c and 'update' not in c], [])
check('nothing new: no restart line', kinds(out, 'restart'), [])
check('progress ends at 100 and never goes back',
      [int(l.split()[1]) for l in kinds(out, 'progress')] == sorted(int(l.split()[1]) for l in kinds(out, 'progress'))
      and kinds(out, 'progress')[-1], 'progress 100')

# --- Updates, helper installs, snaps refresh, restart needed -----------------
d = setup()
write(d, 'sim-full', SIM)
write(d, 'helper-out', 'vendor-apps: installed beslintu-hardware\nvendor-apps: installed coolercontrol 5.1.2\nvendor-apps: parsec is up to date\n')
write(d, 'snap-out', 'firefox 150 from Mozilla✓ refreshed\nsnapd 2.70 from Canonical✓ refreshed\n')
write(d, 'reboot-required', '*** System restart required ***\n')
rc, out = run(d)
check('updates: exit 0', rc, 0)
check('updates: counts per step and in all', kinds(out, 'result', 'end'),
      ['result apt ok 2', 'result helper ok 2', 'result snap ok 2', 'end ok 6'])
real = [c for c in calls(d) if c.startswith('apt-get') and ' -s ' not in c and ' update' not in c]
check('updates: one real full upgrade', [('full-upgrade' in c) for c in real], [True])
check('updates: old config files kept, never asked',
      all(o in real[0] for o in ('--force-confold', '--force-confdef', '-y')), True)
check('updates: the restart line comes before the end line', kinds(out, 'restart', 'end'), ['restart', 'end ok 6'])
st = [l[7:] for l in kinds(out, 'status')]
check('updates: plain status texts in order', st,
      ['Checking for updates…', 'Downloading updates…', 'Installing 2 updates…', 'Adding new Beslintu apps…', 'Updating snaps…'])
check('updates: the commands\' output reaches the log', 'log Setting up something ...' in out, True)
check('order of the real commands: apt, helper, snap',
      [c.split()[0] for c in calls(d) if ' -s ' not in c and ' update' not in c], ['apt-get', 'helper', 'snap'])

# --- Removals ----------------------------------------------------------------
d = setup()
write(d, 'sim-full', SIM + 'Remv oldthing [1]\nRemv other [3]\n')
write(d, 'sim-keep', SIM)
rc, out = run(d)
check('removals: exit 3 and the packages named', (rc, kinds(out, 'removals')), (3, ['removals oldthing other']))
check('removals: nothing installed, no helper or snap run',
      [c for c in calls(d) if ' -s ' not in c and ' update' not in c], [])
check('removals: no end line (the window asks)', kinds(out, 'end'), [])
rc, out = run(d, '--allow-removals')
check('--allow-removals: full upgrade runs, then the rest', (rc, kinds(out, 'result')),
      (0, ['result apt ok 2', 'result helper ok 0', 'result snap ok 0']))
check('--allow-removals: used full-upgrade',
      any('full-upgrade' in c and ' -s ' not in c for c in calls(d)), True)
d = setup()
write(d, 'sim-full', SIM + 'Remv oldthing [1]\n')
write(d, 'sim-keep', SIM)
rc, out = run(d, '--keep-installed')
real = [c for c in calls(d) if c.startswith('apt-get') and ' -s ' not in c and ' update' not in c]
check('--keep-installed: upgrade without removals, then the rest',
      (rc, len(real), 'upgrade --with-new-pkgs' in real[0], 'full-upgrade' in real[0]), (0, 1, True, False))

# --- Failures don't stop the rest --------------------------------------------
d = setup()
write(d, 'sim-full', SIM)
rc, out = run(d, FAKE_UPGRADE_RC='100')
check('apt fails: exit 1, helper and snap still run, end failed', (rc, kinds(out, 'result', 'end')),
      (1, ['result apt failed 0', 'result helper ok 0', 'result snap ok 0', 'end failed 0']))
d = setup()
rc, out = run(d, FAKE_UPDATE_RC='100')
check('a source can\'t be read: apt failed, the rest runs', (rc, kinds(out, 'result')),
      (1, ['result apt failed 0', 'result helper ok 0', 'result snap ok 0']))
d = setup()
write(d, 'helper-out', 'vendor-apps: installed discord 0.0.120\nvendor-apps: could not install parsec, will retry\n')
rc, out = run(d)
check('helper could not install something: helper failed, its installs counted',
      (rc, kinds(out, 'result')[1]), (1, 'result helper failed 1'))
d = setup()
rc, out = run(d, FAKE_SNAP_RC='1')
check('snap fails: snap failed, end failed', (rc, kinds(out, 'result', 'end')[2:]), (1, ['result snap failed 0', 'end failed 0']))

# --- Skipped steps -----------------------------------------------------------
d = setup(snap=False, helper=False)
rc, out = run(d)
check('no snapd, no beslintu-apps: both skipped, still ok', (rc, kinds(out, 'result', 'end')),
      (0, ['result apt ok 0', 'result helper skipped 0', 'result snap skipped 0', 'end ok 0']))

# --- Waits for the automatic updates -----------------------------------------
d = setup()
holder = open(f'{d}/lock', 'r+')
fcntl.lockf(holder, fcntl.LOCK_EX)
threading.Timer(2.5, lambda: (fcntl.lockf(holder, fcntl.LOCK_UN), holder.close())).start()
t0 = time.monotonic()
# The lock is held by this process; lockf locks are per process, so the check
# must happen in the child (it does: update-now is its own process).
rc, out = run(d)
waited = time.monotonic() - t0
check('lock held: says it waits for the automatic updates',
      'status Waiting for the automatic updates to finish…' in out, True)
check('lock held: waits until it is free (about 2.5 s), then updates', (rc, waited >= 2), (0, True))
check('lock held: waiting comes before checking',
      out.index('status Waiting for the automatic updates to finish…') < out.index('status Checking for updates…'), True)
d = setup()
holder = open(f'{d}/lock', 'r+')
fcntl.lockf(holder, fcntl.LOCK_EX)
rc, out = run(d, BESLINTU_UPDATE_LOCK_WAIT='1')
holder.close()
check('lock never freed: gives up waiting and goes on (apt then waits itself)', rc, 0)

# --- The window goes away mid-update --------------------------------------
d = setup()
write(d, 'sim-full', SIM)
write(d, 'helper-out', 'vendor-apps: installed beslintu-hardware\n' * 50)
e = dict(os.environ, PATH=f'{d}/bin', FAKE=d, BESLINTU_UPDATE_TEST='1', BESLINTU_UPDATE_HELPER=f'{d}/vendor-apps',
         BESLINTU_UPDATE_REBOOT=f'{d}/reboot-required', BESLINTU_UPDATE_LOCKS=f'{d}/lock')
p = subprocess.Popen([sys.executable, SCRIPT], stdout=subprocess.PIPE, env=e)
p.stdout.readline()
p.stdout.close()                       # the reader is gone
check('pipe closed after the first line: still runs every step to the end', (p.wait(timeout=60),
      [c.split()[0] for c in calls(d) if ' -s ' not in c and ' update' not in c]), (0, ['apt-get', 'helper', 'snap']))

# --- Usage -------------------------------------------------------------------
d = setup()
rc, _ = run(d, '--bogus')
check('unknown option: exit 2, nothing run', (rc, calls(d)), (2, []))
e = {k: v for k, v in os.environ.items() if k != 'BESLINTU_UPDATE_TEST'}
if os.geteuid() != 0:
    p = subprocess.run([sys.executable, SCRIPT], capture_output=True, text=True, env=e)
    check('not root: refuses with the sudo command', (p.returncode, 'sudo /usr/lib/beslintu/update-now' in p.stderr), (2, True))

print('ALL PASSED' if not FAILED else 'SOME FAILED')
sys.exit(FAILED)
