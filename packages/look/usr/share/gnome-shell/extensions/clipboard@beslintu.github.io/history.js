// What the Beslintu clipboard history keeps (spec 018). No GNOME Shell
// imports, so the release test runs it with plain gjs (tests/clipboard.js).
// Everything stays in memory; nothing here touches the disk.
import GLib from 'gi://GLib';

export const LIMIT = 25;                     // items kept, newest first
export const MAX_BYTES = 10 * 1024 * 1024;   // bigger copies are skipped
// Password managers (KeePassXC, KDE) offer this type with a copied password.
// Its presence alone marks the copy secret, whatever its value.
export const SECRET_MIME = 'x-kde-passwordManagerHint';

const TEXT_MIMES = ['text/plain;charset=utf-8', 'text/plain', 'UTF8_STRING', 'STRING', 'TEXT'];
export const IMAGE_MIME = 'image/png';

export const isSecret = mimetypes => mimetypes.includes(SECRET_MIME);

// What to read from a copy: {kind: 'text' | 'image', mime}, or null when the
// history keeps nothing of it. Text wins (a spreadsheet copy offers its
// cells as text and as a picture); the first text type listed is preferred.
export function pick(mimetypes) {
    if (!mimetypes.length || isSecret(mimetypes))
        return null;
    const text = TEXT_MIMES.find(m => mimetypes.includes(m));
    if (text)
        return {kind: 'text', mime: text};
    if (mimetypes.includes(IMAGE_MIME))
        return {kind: 'image', mime: IMAGE_MIME};
    return null;
}

// Terminals paste with Ctrl+Shift+V; everything else with Ctrl+V.
const TERMINALS = ['org.gnome.ptyxis', 'org.gnome.terminal', 'gnome-terminal-server', 'org.gnome.console',
    'kgx', 'com.mitchellh.ghostty', 'kitty', 'alacritty', 'org.wezfurlong.wezterm', 'xterm'];
export function pasteKeys(wmClass) {
    return TERMINALS.includes((wmClass ?? '').toLowerCase())
        ? ['Control_L', 'Shift_L', 'v'] : ['Control_L', 'v'];
}

export function textItem(text) {
    return {kind: 'text', text, size: new TextEncoder().encode(text).length, key: `t:${text}`};
}

// data: the PNG file's bytes (Uint8Array or GLib.Bytes).
export function imageItem(data) {
    const bytes = data instanceof Uint8Array ? data : data.toArray();
    const sum = GLib.compute_checksum_for_data(GLib.ChecksumType.SHA256, bytes);
    return {kind: 'image', data: bytes, size: bytes.length, key: `i:${sum}`};
}

// The text on one line, at most `max` characters, for the list.
export function preview(text, max = 80) {
    const line = text.replace(/\s+/g, ' ').trim();
    return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

export class History {
    constructor(limit = LIMIT) {
        this.limit = limit;
        this.items = [];   // newest first
        this._next = 1;
    }

    // Keeps `item` at the top; returns false if it was skipped. A copy that
    // is already in the list moves to the top instead of appearing twice.
    add(item, mimetypes = []) {
        if (!item || isSecret(mimetypes) || item.size > MAX_BYTES)
            return false;
        if (item.kind === 'text' && !item.text.trim())
            return false;
        const old = this.items.findIndex(i => i.key === item.key);
        const kept = old >= 0 ? this.items.splice(old, 1)[0] : {...item, id: this._next++};
        this.items.unshift(kept);
        this.items.length = Math.min(this.items.length, this.limit);
        return true;
    }

    get(id) {
        return this.items.find(i => i.id === id) ?? null;
    }

    remove(id) {
        this.items = this.items.filter(i => i.id !== id);
    }

    clear() {
        this.items = [];
    }
}

const TEXTS = {
    en: {
        title: 'Clipboard history',
        empty: 'Nothing copied yet',
        hint: 'Enter pastes · Delete removes',
        picture: 'Picture',
        clear: 'Clear all',
        close: 'Close',
    },
    da: {
        title: 'Udklipsholder',
        empty: 'Intet kopieret endnu',
        hint: 'Enter indsætter · Delete fjerner',
        picture: 'Billede',
        clear: 'Ryd alle',
        close: 'Luk',
    },
};

// The popup's texts for GLib.get_language_names(): Danish when the first
// language is Danish, English otherwise.
export function texts(languages) {
    return /^da([_.@]|$)/.test(languages[0] ?? '') ? TEXTS.da : TEXTS.en;
}
