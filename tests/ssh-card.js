// Tests for the SSH card's pure module (hosts.js).
//   gjs -m tests/ssh-card.js [DIR]   DIR holds hosts.js; default: the source tree
// Prints PASS/FAIL lines and exits 1 on any failure.
import system from 'system';

const here = import.meta.url.replace(/\/[^/]*$/, '');
const dir = system.programArgs[0] ??
    `${here.replace('file://', '')}/../packages/portable/usr/share/gnome-shell/extensions/ssh-card@beslintu.github.io`;
const H = await import(`file://${dir}/hosts.js`);

let failed = 0;
function check(name, got, want) {
    const g = JSON.stringify(got), w = JSON.stringify(want);
    if (g === w) {
        print(`PASS  ${name}`);
    } else {
        print(`FAIL  ${name}\n      got  ${g}\n      want ${w}`);
        failed++;
    }
}

const config = `# my machines
Host rp2-build
    HostName 10.0.0.5
    User manly
Host rp2-build-lan
    HostName 192.168.1.5
Host surface  macmini
    User augustr
Host *.example.org !bad box?
Host=gateway
Include config.d/*
  include ~/other "/etc/ssh/with space"
Match host foo
    User x
Host *
    ServerAliveInterval 30
`;
const p = H.parseConfig(config);
check('aliases in order; several per line; "=" form', p.hosts,
    ['rp2-build', 'rp2-build-lan', 'surface', 'macmini', 'gateway']);
check('wildcard and negated patterns skipped', p.hosts.some(h => /[*?!]/.test(h)), false);
check('Include patterns, any case, quoted', p.includes, ['config.d/*', '~/other', '/etc/ssh/with space']);
check('comments ignored', H.parseConfig('# Host secret\nHost a # Host b\n').hosts, ['a']);
check('empty file', H.parseConfig('').hosts, []);

check('include: relative is under ~/.ssh', H.includePath('config.d/*', '/home/u'), '/home/u/.ssh/config.d/*');
check('include: ~ is home', H.includePath('~/x', '/home/u'), '/home/u/x');
check('include: absolute kept', H.includePath('/etc/ssh/a', '/home/u'), '/etc/ssh/a');
check('glob: * and ?', ['work.conf', 'home.conf', 'notes.txt', 'a.conf'].filter(n => H.globRegExp('*.conf').test(n)),
    ['work.conf', 'home.conf', 'a.conf']);
check('glob: dots are literal', H.globRegExp('a.b').test('axb'), false);

const g = H.parseResolved('user manly\nhostname 10.0.0.5\nport 22\nproxycommand none\nidentityfile ~/.ssh/id\n');
check('ssh -G: user, hostname, port, not proxied', g, {user: 'manly', hostname: '10.0.0.5', port: 22, proxied: false});
check('ssh -G: ProxyJump counts as proxied', H.parseResolved('hostname h\nport 2222\nproxyjump gw\n').proxied, true);
check('ssh -G: ProxyCommand counts as proxied', H.parseResolved('hostname h\nproxycommand nc %h %p\n').proxied, true);
check('subtitle: user@host', H.subtitle(g), 'manly@10.0.0.5');
check('subtitle: port when not 22', H.subtitle({user: '', hostname: 'h', port: 2222}), 'h:2222');
check('merge: first file wins, no duplicates', H.mergeHosts([['a', 'b'], ['b', 'c'], ['a']]), ['a', 'b', 'c']);

// Hidden hosts (~/.config/beslintu/ssh-card-hidden).
check('hidden: one per line, blanks, comments and duplicates skipped',
    H.parseHidden('surface\n\n  rp2-build-lan \n# note\nsurface\n'), ['surface', 'rp2-build-lan']);
check('hidden: missing file', H.parseHidden(null), []);
check('hidden: written one per line', H.formatHidden(['a', 'b']), 'a\nb\n');
check('hidden: written empty', H.formatHidden([]), '');
check('split: config order kept, hidden ones apart',
    H.splitHidden(['rp2-build', 'rp2-build-lan', 'surface', 'macmini'], ['surface', 'rp2-build-lan']),
    {shown: ['rp2-build', 'macmini'], hidden: ['rp2-build-lan', 'surface']});
check('split: a hidden alias gone from the config is not counted',
    H.splitHidden(['a'], ['gone']), {shown: ['a'], hidden: []});
check('hide: added once', H.hide(H.hide(['a'], 'b'), 'b'), ['a', 'b']);
check('show: removed', H.show(['a', 'b'], 'a'), ['b']);
check('hidden label', [H.hiddenLabel(1), H.hiddenLabel(3)], ['1 hidden', '3 hidden']);

// Rename (spec 005, 2026-12-10): the alias itself, in Host and Match lines.
const cfg = `# my hosts
Match originalhost macmini exec "nc -z -w 1 192.168.1.189 22 2>/dev/null"
    HostName 192.168.1.189

Host macmini
    # macmini over Tailscale
    HostName 100.112.80.117

Host macmini2 build macmini.old  # a comment naming macmini
    HostName 10.0.0.2
Host="quoted" macmini-x
Match host other,macmini user manly
`;
check('rename: Host and Match lines, only whole names, comments and others untouched',
    H.renameHost(cfg, 'macmini', 'mini'), `# my hosts
Match originalhost mini exec "nc -z -w 1 192.168.1.189 22 2>/dev/null"
    HostName 192.168.1.189

Host mini
    # macmini over Tailscale
    HostName 100.112.80.117

Host macmini2 build macmini.old  # a comment naming macmini
    HostName 10.0.0.2
Host="quoted" macmini-x
Match host other,mini user manly
`);
check('rename: one name of several on a Host line', H.renameHost('Host a build c\n', 'build', 'b2'), 'Host a b2 c\n');
check('rename: Host=x form and quoted name',
    H.renameHost('Host=x\nHost "y" z\n', 'x', 'x1') + H.renameHost('Host "y" z\n', 'y', 'y1'), 'Host=x1\nHost "y" z\nHost "y1" z\n');
check('rename: name not defined in this file gives null', H.renameHost(cfg, 'surface', 's'), null);
check('rename: a name only in a Match line is not a host here', H.renameHost('Match originalhost m\n  User u\n', 'm', 'n'), null);
check('valid names: letters, digits, dot, dash, underscore',
    ['mini', 'rp2-build', 'my_pc.home', 'a'].map(n => H.validName(n, ['macmini'])), [true, true, true, true]);
check('invalid names: empty, spaces, patterns, leading dash, taken, too long',
    ['', 'my pc', 'pc*', '-x', 'macmini', 'x'.repeat(65), 'a/b', 'a"b'].map(n => H.validName(n, ['macmini'])),
    [false, false, false, false, false, false, false, false]);
check('rename keeps a hidden host hidden', H.renameHidden(['a', 'old', 'b'], 'old', 'new'), ['a', 'new', 'b']);
check('rename of a shown host leaves the hidden list', H.renameHidden(['a'], 'old', 'new'), ['a']);

if (failed)
    print(`${failed} FAILED`);
system.exit(failed ? 1 : 0);
