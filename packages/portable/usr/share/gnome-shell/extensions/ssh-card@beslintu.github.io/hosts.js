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

// --- Rename (spec 005, 2026-12-10) -----------------------------------------
// Renaming a host renames the alias itself, so `ssh <new>` works everywhere.

const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A name ssh and the card both handle: no spaces, quotes, patterns or slashes,
// no leading dash (ssh would read it as an option), not already taken.
export function validName(name, existing) {
    return /^[A-Za-z0-9_][A-Za-z0-9._-]{0,63}$/.test(name) && !existing.includes(name);
}

// One config file's text with alias `from` renamed to `to` in its Host lines
// and in Match host/originalhost lists; every other byte stays. null when
// no Host line in this text defines `from`.
export function renameHost(text, from, to) {
    let defined = false;
    const word = new RegExp(`(^|[\\s=])(")?${escRe(from)}\\2(?=\\s|$)`, 'g');
    const out = text.split('\n').map(raw => {
        const hash = raw.indexOf('#');
        const code = hash >= 0 ? raw.slice(0, hash) : raw;
        const rest = hash >= 0 ? raw.slice(hash) : '';
        const m = /^(\s*host)(\s*=\s*|\s+)(.*)$/i.exec(code);
        if (m) {
            const value = m[3].replace(word, (_, pre, q = '') => {
                defined = true;
                return `${pre}${q}${to}${q}`;
            });
            return m[1] + m[2] + value + rest;
        }
        if (/^\s*match\s/i.test(code))
            return code.replace(/(\b(?:original)?host\s+)(\S+)/gi, (_, kw, list) =>
                kw + list.split(',').map(x => x === from ? to : x).join(',')) + rest;
        return raw;
    });
    return defined ? out.join('\n') : null;
}

// The hidden list after a rename: a hidden host stays hidden.
export const renameHidden = (hidden, from, to) => hidden.map(a => a === from ? to : a);
