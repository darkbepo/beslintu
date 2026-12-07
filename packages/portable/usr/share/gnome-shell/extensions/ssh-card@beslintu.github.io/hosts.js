// What the Beslintu SSH card shows. Pure functions only: no GNOME Shell
// imports, so the release test runs them with plain gjs (tests/ssh-card.js).

// A config line as [keyword (lower case), rest]; "Key value" or "Key=value".
function splitLine(line) {
    const m = /^\s*([A-Za-z]+)\s*(?:=\s*|\s+)(.*?)\s*$/.exec(line);
    return m ? [m[1].toLowerCase(), m[2]] : null;
}

// Words of a value, honouring double quotes.
function words(value) {
    return [...value.matchAll(/"([^"]*)"|(\S+)/g)].map(m => m[1] ?? m[2]);
}

const isPattern = w => /[*?!]/.test(w);

// Host aliases (in order, patterns skipped) and Include patterns of one file.
export function parseConfig(text) {
    const hosts = [], includes = [];
    for (const raw of text.split('\n')) {
        const line = raw.replace(/#.*/, '');
        const kv = splitLine(line);
        if (!kv)
            continue;
        const [key, value] = kv;
        if (key === 'host')
            hosts.push(...words(value).filter(w => !isPattern(w)));
        else if (key === 'include')
            includes.push(...words(value));
    }
    return {hosts, includes};
}

// An Include pattern as an absolute path: ~ is home, relative is under ~/.ssh.
export function includePath(pattern, home) {
    if (pattern.startsWith('~/'))
        return `${home}/${pattern.slice(2)}`;
    if (pattern.startsWith('/'))
        return pattern;
    return `${home}/.ssh/${pattern}`;
}

// A shell glob for one path component as a RegExp (* and ? only).
export function globRegExp(glob) {
    const re = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
    return new RegExp(`^${re}$`);
}

// The resolved settings `ssh -G alias` prints, as the card needs them.
export function parseResolved(text) {
    const kv = {};
    for (const line of text.split('\n')) {
        const sp = line.indexOf(' ');
        if (sp > 0)
            kv[line.slice(0, sp).toLowerCase()] = line.slice(sp + 1).trim();
    }
    const set = v => v !== undefined && v !== '' && v.toLowerCase() !== 'none';
    return {
        user: kv.user ?? '',
        hostname: kv.hostname ?? '',
        port: Number(kv.port) || 22,
        proxied: set(kv.proxyjump) || set(kv.proxycommand),
    };
}

// The small line under the alias: user@hostname, :port when not 22.
export function subtitle(r) {
    const who = r.user ? `${r.user}@${r.hostname}` : r.hostname;
    return r.port !== 22 ? `${who}:${r.port}` : who;
}

// Aliases from several files' parseConfig results, first one wins.
export function mergeHosts(lists) {
    const seen = new Set();
    return lists.flat().filter(h => !seen.has(h) && seen.add(h));
}

// Hidden hosts: one alias per line in ~/.config/beslintu/ssh-card-hidden.
// Hiding only takes a host off the card; it stays in ~/.ssh/config.
export function parseHidden(text) {
    const out = [];
    for (const line of (text ?? '').split('\n')) {
        const a = line.trim();
        if (a && !a.startsWith('#') && !out.includes(a))
            out.push(a);
    }
    return out;
}

export const formatHidden = list => list.map(a => `${a}\n`).join('');

// The card's rows and the hidden ones, both in config order. A hidden alias
// that is no longer in the config is left out.
export function splitHidden(aliases, hidden) {
    return {
        shown: aliases.filter(a => !hidden.includes(a)),
        hidden: aliases.filter(a => hidden.includes(a)),
    };
}

export const hide = (hidden, alias) => hidden.includes(alias) ? hidden : [...hidden, alias];
export const show = (hidden, alias) => hidden.filter(a => a !== alias);
export const hiddenLabel = n => `${n} hidden`;
