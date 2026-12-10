#!/usr/bin/python3
# Tests /usr/lib/beslintu/keyring-setup (or the path in argv[1]) against a
# real gnome-keyring-daemon. Run it only through tests/keyring-setup: it needs
# a throwaway HOME, XDG dirs and session bus, or it touches the real keyring.
import os, subprocess, sys, tempfile, time
import gi
gi.require_version('Gio', '2.0')
from gi.repository import Gio, GLib

SCRIPT = sys.argv[1] if len(sys.argv) > 1 else '/usr/lib/beslintu/keyring-setup'
BUS = 'org.freedesktop.secrets'
ROOT = '/org/freedesktop/secrets'
LOGIN = ROOT + '/collection/login'
SVC = 'org.freedesktop.Secret.Service'
PROPS = 'org.freedesktop.DBus.Properties'
KEYRINGS = os.path.join(os.environ['XDG_DATA_HOME'], 'keyrings')
FAILED = 0


def check(desc, ok):
    global FAILED
    print(('PASS ' if ok else 'FAIL ') + desc)
    FAILED |= not ok


# One connection for the whole test: the keyring drops a session when the
# connection that opened it closes.
CONN = Gio.bus_get_sync(Gio.BusType.SESSION)


def bus():
    return CONN


def call(path, iface, method, args, rtype=None):
    r = bus().call_sync(BUS, path, iface, method, args,
                        GLib.VariantType(rtype) if rtype else None,
                        Gio.DBusCallFlags.NONE, 10000, None)
    return r.unpack() if r else None


def session():
    return call(ROOT, SVC, 'OpenSession', GLib.Variant('(sv)', ('plain', GLib.Variant('s', ''))), '(vo)')[1]


def collections():
    return call(ROOT, PROPS, 'Get', GLib.Variant('(ss)', (SVC, 'Collections')), '(v)')[0]


def locked():
    return call(LOGIN, PROPS, 'Get', GLib.Variant('(ss)', ('org.freedesktop.Secret.Collection', 'Locked')), '(v)')[0]


def lock():
    call(ROOT, SVC, 'Lock', GLib.Variant('(ao)', ([LOGIN],)))


def unlock_needs_prompt():
    """True when unlocking would show a password prompt."""
    unlocked, prompt = call(ROOT, SVC, 'Unlock', GLib.Variant('(ao)', ([LOGIN],)), '(aoo)')
    return prompt != '/'


def store(value):
    s = session()
    props = {'org.freedesktop.Secret.Item.Label': GLib.Variant('s', 'test'),
             'org.freedesktop.Secret.Item.Attributes': GLib.Variant('a{ss}', {'app': 'test'})}
    call(LOGIN, 'org.freedesktop.Secret.Collection', 'CreateItem',
         GLib.Variant('(a{sv}(oayays)b)', (props, (s, b'', value.encode(), 'text/plain'), True)))


def read():
    items = call(LOGIN, 'org.freedesktop.Secret.Collection', 'SearchItems',
                 GLib.Variant('(a{ss})', ({'app': 'test'},)), '(ao)')[0]
    secret = call(items[0], 'org.freedesktop.Secret.Item', 'GetSecret', GLib.Variant('(o)', (session(),)), '((oayays))')[0]
    return bytes(secret[2]).decode()


def restart_daemon():
    """A new login: stop this test bus's daemon (only that one, never the
    user's real one); the next call starts a fresh one."""
    try:
        pid = bus().call_sync('org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus',
                              'GetConnectionUnixProcessID', GLib.Variant('(s)', (BUS,)),
                              GLib.VariantType('(u)'), Gio.DBusCallFlags.NONE, 5000, None).unpack()[0]
    except GLib.Error:
        return  # not running
    os.kill(pid, 15)
    for _ in range(50):
        try:
            os.kill(pid, 0)
            time.sleep(0.1)
        except ProcessLookupError:
            return


def fresh(password):
    """A login keyring with this password (None: no keyring at all), locked."""
    restart_daemon()
    subprocess.run(['rm', '-rf', KEYRINGS])
    restart_daemon()  # forget the deleted keyrings
    if password is not None:
        path = call(ROOT, 'org.gnome.keyring.InternalUnsupportedGuiltRiddenInterface', 'CreateWithMasterPassword',
                    GLib.Variant('(a{sv}(oayays))', ({'org.freedesktop.Secret.Collection.Label': GLib.Variant('s', 'login')},
                                                     (session(), b'', password.encode(), 'text/plain'))), '(o)')[0]
        assert path == LOGIN, path
        call(ROOT, SVC, 'SetAlias', GLib.Variant('(so)', ('default', LOGIN)))
        store('s3cret')
        lock()


def run(answers):
    """Runs the script; the stub zenity gives these answers in turn
    (None = Cancel). Returns how many times the dialog was shown."""
    stub = tempfile.mkdtemp()
    with open(os.path.join(stub, 'answers'), 'w') as f:
        f.write(''.join('CANCEL\n' if a is None else a + '\n' for a in answers))
    with open(os.path.join(stub, 'zenity'), 'w') as f:
        f.write('#!/bin/sh\necho x >> "%s/shown"\ncase "$*" in *--entry*) ;; *) exit 0;; esac\n'
                'a=$(head -1 "%s/answers"); sed -i 1d "%s/answers"\n'
                '[ "$a" = CANCEL ] || [ -z "$a" ] && exit 1\nprintf "%%s\\n" "$a"\n' % (stub, stub, stub))
    os.chmod(os.path.join(stub, 'zenity'), 0o755)
    env = dict(os.environ, PATH=stub + ':' + os.environ['PATH'])
    subprocess.run([SCRIPT], env=env, timeout=60)
    shown = os.path.join(stub, 'shown')
    return sum(1 for _ in open(shown)) if os.path.exists(shown) else 0


# 1. Password login: PAM unlocked the keyring; nothing to do, no dialog.
fresh('pw')
call(ROOT, 'org.gnome.keyring.InternalUnsupportedGuiltRiddenInterface', 'UnlockWithMasterPassword',
     GLib.Variant('(o(oayays))', (LOGIN, (session(), b'', b'pw', 'text/plain'))))
check('unlocked at login: no dialog', run([]) == 0)
restart_daemon()
check('unlocked at login: keyring keeps its password', locked() and unlock_needs_prompt())

# 2. Automatic login, user cancels: nothing changes.
fresh('pw')
check('locked, Cancel: one dialog', run([None]) == 1)
check('locked, Cancel: keyring still locked', locked())

# 3. Automatic login, wrong then right password.
fresh('pw')
check('locked: asks again after a wrong password', run(['nope', 'pw']) >= 2)
check('locked: unlocked right away', not locked())
check('locked: saved secrets still there', read() == 's3cret')
restart_daemon()
# A new automatic login: the daemon starts the passwordless keyring locked
# (seen on GNOME 50); the script must open it without asking.
check('next login, straight after start: no dialog', run([]) == 0)
check('next login, straight after start: keyring unlocked', not locked())
restart_daemon()
check('next login: no password needed', not unlock_needs_prompt())
check('next login: saved secrets still there', read() == 's3cret')
check('next login: no dialog', run([]) == 0)

# 4. Three wrong passwords: gives up for this login, keyring untouched.
fresh('pw')
run(['a', 'b', 'c', 'pw'])
check('three wrong passwords: keyring still locked with its password', locked())

# 5. No login keyring yet (fresh automatic-login account): made without a password.
fresh(None)
check('no keyring: no dialog', run([]) == 0)
check('no keyring: login keyring created', LOGIN in collections())
restart_daemon()
check('no keyring: next login needs no password', not unlock_needs_prompt())
alias = call(ROOT, SVC, 'ReadAlias', GLib.Variant('(s)', ('default',)), '(o)')[0]
check('no keyring: it is the default keyring', alias == LOGIN)

restart_daemon()
sys.exit(FAILED)
