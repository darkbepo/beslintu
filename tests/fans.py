#!/usr/bin/python3
# Tests for beslintu-hardware's fan helper (spec 013, ticket 03) against a fake
# CoolerControl API (the calls coolercontrold 5.1 answers, see the ticket).
# Usage: tests/fans.py [SCRIPT]  (default: the source tree's helper).
import base64, http.server, importlib.machinery, importlib.util, json, os, subprocess, sys, tempfile, threading

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../packages/hardware/usr/lib/beslintu/hardware/fans')
FAILED = 0


def check(desc, got, want):
    global FAILED
    if got == want:
        print('PASS  ' + desc)
    else:
        print(f'FAIL  {desc}\n      got  {got!r}\n      want {want!r}')
        FAILED = 1


loader = importlib.machinery.SourceFileLoader('fans', SCRIPT)
spec = importlib.util.spec_from_loader('fans', loader)
F = importlib.util.module_from_spec(spec)
loader.exec_module(F)


def chan(fixed):
    return {'speed_options': {'fixed_enabled': fixed}}


DEVICES = {'devices': [
    {'type': 'CPU', 'uid': 'cpu1', 'name': 'Intel CPU', 'info': {'channels': {},
     'temps': {'temp1': {'label': 'CPU Temp Package'}}}},
    {'type': 'GPU', 'uid': 'gpu1', 'name': 'RTX 3070', 'info': {'channels': {'fan1': chan(True)}, 'temps': {}}},
    {'type': 'Hwmon', 'uid': 'it87', 'name': 'it8689', 'info': {'channels': {
        'fan1': chan(True), 'fan2': chan(True), 'fan3': chan(False), 'temp1': {}}, 'temps': {}}},
    {'type': 'Hwmon', 'uid': 'acpi', 'name': 'acpi_fan', 'info': {'channels': {'fan1': chan(False)}, 'temps': {}}},
]}

# --- Pure logic --------------------------------------------------------------
check('fans controlled: writable Hwmon channels only, never the GPU',
      F.controlled(DEVICES), [('it87', 'fan1'), ('it87', 'fan2')])
check('temperature source: the CPU device\'s first sensor', F.cpu_temp(DEVICES), ('cpu1', 'temp1'))
check('no CPU device: no source', F.cpu_temp({'devices': []}), None)
for m in F.MODES:
    pts = F.CURVES[m]
    ok = (pts[0][0] == 0 and pts[-1][1] == 100 and all(a[0] < b[0] and a[1] <= b[1] for a, b in zip(pts, pts[1:])))
    check(f'{m}: curve starts at 0 °C, never falls, ends at 100 %', ok, True)
check('full speed by 85 °C in every mode (Quiet is never unsafe)',
      [min(t for t, p in F.CURVES[m] if p == 100) <= 85 for m in F.MODES], [True] * 3)
check('Quiet is quietest, Performance loudest, at 60 °C',
      F.speed_at('quiet', 60) < F.speed_at('balanced', 60) < F.speed_at('performance', 60), True)
check('needs an extra driver: Gigabyte or MSI without a controllable fan',
      [F.needs_driver(v, n) for v, n in [('Gigabyte Technology Co., Ltd.', 0), ('Micro-Star International Co., Ltd.', 0),
                                         ('Gigabyte Technology Co., Ltd.', 2), ('ASUSTeK COMPUTER INC.', 0)]],
      [True, True, False, False])
check('driver package per board', [F.driver_for('Gigabyte Technology Co., Ltd.'), F.driver_for('Micro-Star International Co., Ltd.'), F.driver_for('ASUSTeK')],
      ['it87-dkms', 'nct6687d-dkms', None])

# --- Against a fake coolercontrold -------------------------------------------
class Fake:
    password = 'coolAdmin'
    tokens = set()
    profiles = {}
    assigned = {}
    calls = []
    broken = False


class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        return json.loads(self.rfile.read(n) or b'null')

    def reply(self, code, obj=None, headers=()):
        data = json.dumps(obj).encode() if obj is not None else b''
        self.send_response(code)
        for k, v in headers:
            self.send_header(k, v)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def authed(self, cookie_ok=True):
        a = self.headers.get('Authorization', '')
        if a.startswith('Bearer ') and a[7:] in Fake.tokens:
            return True
        return cookie_ok and 'session=ok' in (self.headers.get('Cookie') or '')

    def do_POST(self):
        Fake.calls.append(('POST', self.path))
        if self.path == '/login':
            want = 'Basic ' + base64.b64encode(f'CCAdmin:{Fake.password}'.encode()).decode()
            if self.headers.get('Authorization') == want:
                return self.reply(200, None, [('Set-Cookie', 'session=ok; Path=/')])
            return self.reply(401)
        if self.path == '/tokens':
            if 'session=ok' not in (self.headers.get('Cookie') or ''):
                return self.reply(401)
            t = 'cc_' + os.urandom(16).hex()
            Fake.tokens.add(t)
            return self.reply(200, {'token': t})
        if self.path == '/profiles':
            if not self.authed():
                return self.reply(401)
            p = self.body()
            Fake.profiles[p['uid']] = p
            return self.reply(200, p)
        self.reply(404)

    def do_PUT(self):
        Fake.calls.append(('PUT', self.path))
        if not self.authed():
            return self.reply(401)
        if self.path == '/profiles':
            p = self.body()
            if p['uid'] not in Fake.profiles:
                return self.reply(404)
            Fake.profiles[p['uid']] = p
            return self.reply(200, p)
        parts = self.path.strip('/').split('/')
        if len(parts) == 5 and parts[0] == 'devices' and parts[2] == 'settings' and parts[4] == 'profile':
            if parts[3] == 'fan2' and Fake.broken:
                return self.reply(500, {'error': 'Read-only file system'})
            Fake.assigned[(parts[1], parts[3])] = self.body()['profile_uid']
            return self.reply(200)
        self.reply(404)

    def do_GET(self):
        Fake.calls.append(('GET', self.path))
        if not self.authed():
            return self.reply(401)
        if self.path == '/devices':
            return self.reply(200, DEVICES)
        if self.path == '/profiles':
            return self.reply(200, {'profiles': list(Fake.profiles.values())})
        self.reply(404)


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
T = tempfile.mkdtemp()
fsys = os.path.join(T, 'sys/class/dmi/id')
os.makedirs(fsys)
with open(os.path.join(fsys, 'board_vendor'), 'w') as f:
    f.write('Gigabyte Technology Co., Ltd.\n')
ENV = dict(os.environ, BESLINTU_FANS_API=f'http://127.0.0.1:{srv.server_port}', BESLINTU_FANS_STATE=os.path.join(T, 'state'),
           BESLINTU_FANS_RUN=os.path.join(T, 'run'), BESLINTU_SYS=os.path.join(T, 'sys'), BESLINTU_FANS_WAIT='1',
           PATH=os.environ['PATH'])


def run(*args):
    r = subprocess.run([SCRIPT, *args], env=ENV, capture_output=True, text=True, timeout=60)
    return r.returncode


def status():
    try:
        return json.load(open(os.path.join(T, 'run/status.json')))
    except OSError:
        return None


check('first start: exits 0', run('apply'), 0)
check('first start: a write token kept, root-only',
      (len(Fake.tokens), oct(os.stat(os.path.join(T, 'state/token')).st_mode & 0o777)), (1, '0o600'))
check('first start: one Beslintu profile with the Quiet curve from the CPU temperature',
      {k: (v['speed_profile'], v['temp_source']) for k, v in Fake.profiles.items()},
      {'beslintu': (F.CURVES['quiet'], {'device_uid': 'cpu1', 'temp_name': 'temp1'})})
check('first start: every controllable case/CPU fan follows it, the GPU fan doesn\'t',
      Fake.assigned, {('it87', 'fan1'): 'beslintu', ('it87', 'fan2'): 'beslintu'})
check('status for the menu', status(),
      {'ready': True, 'mode': 'quiet', 'fans': 2, 'needs_driver': False, 'driver_installed': False})
check('status file readable by everyone', oct(os.stat(os.path.join(T, 'run/status.json')).st_mode & 0o777), '0o644')

check('switch to Performance: exits 0', run('set', 'performance'), 0)
check('switch: the profile\'s curve changes, assignments stay',
      (Fake.profiles['beslintu']['speed_profile'], len(Fake.assigned)), (F.CURVES['performance'], 2))
check('switch: status says performance', status()['mode'], 'performance')

Fake.password = 'users-own'          # the user changed CoolerControl's password
Fake.calls.clear()
check('next boot after a password change: still works with the kept token', run('apply'), 0)
check('...and keeps the user\'s choice, without logging in', (status()['mode'], ('POST', '/login') in Fake.calls),
      ('performance', False))

Fake.broken = True
check('one fan refusing: the others still follow, menu still shown',
      (run('set', 'balanced'), status()['ready'], status()['fans'], status()['mode']), (0, True, 1, 'balanced'))
Fake.broken = False
run('set', 'performance')
check('bad mode refused', run('set', 'turbo'), 2)
check('unknown command refused', run('rm', '-rf'), 2)
check('bad mode changes nothing', Fake.profiles['beslintu']['speed_profile'], F.CURVES['performance'])

os.remove(os.path.join(T, 'state/token'))  # token lost, password not the default
check('no token and password changed: exits 0, nothing reset', run('apply'), 0)
check('...the menu is hidden', status()['ready'], False)

# Gigabyte board, no controllable fan yet: the case-fans item; gone once it87 is loaded.
DEVICES['devices'] = [d for d in DEVICES['devices'] if d['uid'] != 'it87']
run('apply')
check('Gigabyte, no fans: needs the driver, not loaded', (status()['fans'], status()['needs_driver'], status()['driver_installed']), (0, True, False))
os.makedirs(os.path.join(T, 'sys/module/it87'))
run('apply')
check('it87 loaded (blue screen done): driver installed', status()['driver_installed'], True)
srv.shutdown()
ENV['BESLINTU_FANS_API'] = 'http://127.0.0.1:9'
check('CoolerControl not running: exits 0, not ready', (run('apply'), status()['ready']), (0, False))

sys.exit(FAILED)
