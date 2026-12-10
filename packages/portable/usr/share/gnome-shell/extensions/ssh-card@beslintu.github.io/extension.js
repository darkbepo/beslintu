// Beslintu SSH card (dev disk only): the hosts in ~/.ssh/config on the
// desktop, under the status card. Click opens a terminal running
// `ssh <alias>`; right-click opens a menu: copy that command, hide the host
// from the card (it stays in the config), rename it (the alias itself, in
// the config), edit the config. "N hidden" at the
// bottom brings hidden hosts back. Parsing lives in hosts.js.
//
// Stacking: Ubuntu's desktop icons (DING) are a full-screen window that takes
// every click on the desktop, so the card can't live in the background layer
// like the status card. It sits in the window group just above the desktop
// window and is put back there whenever the windows restack, so normal
// windows still cover it.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as BoxPointer from 'resource:///org/gnome/shell/ui/boxpointer.js';
import * as ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Hosts from './hosts.js';

Gio._promisify(Gio.File.prototype, 'load_contents_async');
Gio._promisify(Gio.Subprocess.prototype, 'communicate_utf8_async');
Gio._promisify(Gio.SocketClient.prototype, 'connect_to_host_async');
Gio._promisify(Gio.File.prototype, 'replace_contents_bytes_async', 'replace_contents_finish');

const MARGIN = 24;          // px from the work area's corner, as the status card
const GAP = 12;             // px between the status card and this one
const CHECK_EVERY = 60;     // s between reachability checks
const CONNECT_TIMEOUT = 3;  // s
const MAX_DEPTH = 4;        // Include nesting

const isCancel = e => e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED);

async function readOpt(path, cancel) {
    try {
        const [bytes] = await Gio.File.new_for_path(path).load_contents_async(cancel);
        return new TextDecoder().decode(bytes);
    } catch (e) {
        if (isCancel(e))
            throw e;
        return null;
    }
}

// Paths an Include pattern names; * and ? only in the last component.
function expandInclude(pattern, home) {
    const path = Hosts.includePath(pattern, home);
    const slash = path.lastIndexOf('/');
    const dir = path.slice(0, slash), base = path.slice(slash + 1);
    if (!/[*?]/.test(base))
        return [path];
    const re = Hosts.globRegExp(base);
    const names = [];
    try {
        const en = Gio.File.new_for_path(dir).enumerate_children('standard::name',
            Gio.FileQueryInfoFlags.NONE, null);
        let info;
        while ((info = en.next_file(null)))
            if (re.test(info.get_name()))
                names.push(info.get_name());
        en.close(null);
    } catch (e) {
        // No such directory: nothing to include.
    }
    return names.sort().map(n => `${dir}/${n}`);
}

async function readHosts(path, home, cancel, depth = 0) {
    const text = await readOpt(path, cancel);
    if (text === null)
        return [];
    const {hosts, includes} = Hosts.parseConfig(text);
    const lists = [hosts];
    if (depth < MAX_DEPTH)
        for (const pattern of includes)
            for (const p of expandInclude(pattern, home))
                lists.push(await readHosts(p, home, cancel, depth + 1));
    return Hosts.mergeHosts(lists);
}

async function resolve(alias, cancel) {
    try {
        const proc = Gio.Subprocess.new(['ssh', '-G', '--', alias],
            Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
        const [out] = await proc.communicate_utf8_async(null, cancel);
        return Hosts.parseResolved(out ?? '');
    } catch (e) {
        if (isCancel(e))
            throw e;
        return {user: '', hostname: alias, port: 22, proxied: true};   // unknown: no dot
    }
}

// Does something answer on the host's SSH port? A TCP connect, no login.
async function reachable(r, cancel) {
    const client = new Gio.SocketClient({timeout: CONNECT_TIMEOUT});
    try {
        const conn = await client.connect_to_host_async(r.hostname, r.port, cancel);
        conn.close(null);
        return true;
    } catch (e) {
        if (isCancel(e))
            throw e;
        return false;
    }
}

function openTerminal(alias) {
    const argv = GLib.find_program_in_path('xdg-terminal-exec')
        ? ['xdg-terminal-exec', 'ssh', alias]
        : ['ptyxis', '--new-window', '--', 'ssh', alias];
    try {
        Gio.Subprocess.new(argv, Gio.SubprocessFlags.NONE);
    } catch (e) {
        Main.notifyError('Could not open a terminal', e.message);
    }
}

// A menu under `source` with [label, action] items; gone once closed.
function popup(source, items) {
    const menu = new PopupMenu.PopupMenu(source, 0.1, St.Side.TOP);
    const manager = new PopupMenu.PopupMenuManager(source);
    manager.addMenu(menu);
    Main.uiGroup.add_child(menu.actor);
    for (const [label, action] of items)
        menu.addAction(label, action);
    menu.connect('open-state-changed', (_m, open) => {
        if (!open)
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
                menu.destroy();
                return GLib.SOURCE_REMOVE;
            });
    });
    menu.open(BoxPointer.PopupAnimation.FULL);
}

// The config file and the files it includes, in the order ssh reads them.
function configFiles(path, home, depth = 0, out = []) {
    out.push(path);
    if (depth >= MAX_DEPTH)
        return out;
    let text = null;
    try {
        text = new TextDecoder().decode(GLib.file_get_contents(path)[1]);
    } catch (e) {
        return out;
    }
    for (const pattern of Hosts.parseConfig(text).includes)
        for (const p of expandInclude(pattern, home))
            configFiles(p, home, depth + 1, out);
    return out;
}

// Renames alias `from` to `to` in the file that defines it; a copy of that
// file stays as <file>.bak-card. Throws when nothing defines it.
function renameInConfig(home, from, to) {
    for (const path of configFiles(`${home}/.ssh/config`, home)) {
        let text;
        try {
            text = new TextDecoder().decode(GLib.file_get_contents(path)[1]);
        } catch (e) {
            continue;
        }
        const renamed = Hosts.renameHost(text, from, to);
        if (renamed === null)
            continue;
        const file = Gio.File.new_for_path(path);
        file.copy(Gio.File.new_for_path(`${path}.bak-card`), Gio.FileCopyFlags.OVERWRITE, null, null);
        file.replace_contents(new TextEncoder().encode(renamed), null, false,
            Gio.FileCreateFlags.NONE, null);   // atomic: a temporary file renamed over it
        return;
    }
    throw new Error(`No Host line for ${from} found`);
}

// A small dialog asking for the new name; onOk(name) only for a valid one.
function askName(alias, existing, onOk) {
    const dialog = new ModalDialog.ModalDialog({styleClass: 'bssh-rename'});
    const box = new St.BoxLayout({vertical: true, style_class: 'bssh-rename-box'});
    box.add_child(new St.Label({text: `Rename ${alias}`, style_class: 'bssh-rename-title'}));
    const entry = new St.Entry({text: alias, can_focus: true, x_expand: true,
        style_class: 'bssh-rename-entry'});
    box.add_child(entry);
    const hint = new St.Label({style_class: 'bssh-rename-hint',
        text: `The name you type after “ssh”, and the name to tell Claude.`});
    box.add_child(hint);
    dialog.contentLayout.add_child(box);
    const others = existing.filter(a => a !== alias);
    const name = () => entry.get_text().trim();
    const valid = () => name() !== alias && Hosts.validName(name(), others);
    const ok = () => {
        if (!valid())
            return;
        const to = name();
        dialog.close();
        onOk(to);
    };
    dialog.addButton({label: 'Cancel', action: () => dialog.close(), key: Clutter.KEY_Escape});
    const button = dialog.addButton({label: 'Rename', action: ok, default: true});
    const update = () => {
        const n = name();
        button.reactive = valid();
        hint.text = others.includes(n) ? `${n} is already used.`
            : n && n !== alias && !Hosts.validName(n, others) ? 'Only letters, digits, “.”, “_” and “-”.'
                : 'The name you type after “ssh”, and the name to tell Claude.';
    };
    entry.clutter_text.connect('text-changed', update);
    entry.clutter_text.connect('activate', ok);
    update();
    dialog.setInitialKeyFocus(entry);
    dialog.open();
    entry.clutter_text.set_selection(0, -1);
    return dialog;
}

function editConfig(home) {
    const path = `${home}/.ssh/config`;
    try {
        if (GLib.find_program_in_path('gnome-text-editor'))
            Gio.Subprocess.new(['gnome-text-editor', path], Gio.SubprocessFlags.NONE);
        else
            Gio.AppInfo.launch_default_for_uri(`file://${path}`, null);
    } catch (e) {
        Main.notifyError('Could not open the SSH config', e.message);
    }
}

class Row {
    constructor(alias, onMenu) {
        this.alias = alias;
        this.actor = new St.Button({style_class: 'bssh-row', x_expand: true,
            button_mask: St.ButtonMask.ONE | St.ButtonMask.THREE, can_focus: true});
        const box = new St.BoxLayout({style_class: 'bssh-box', x_expand: true});
        this._dot = new St.Widget({style_class: 'bssh-dot', y_align: Clutter.ActorAlign.CENTER});
        const text = new St.BoxLayout({vertical: true, x_expand: true});
        text.add_child(new St.Label({style_class: 'bssh-name', text: alias}));
        this._sub = new St.Label({style_class: 'bssh-sub', text: ''});
        text.add_child(this._sub);
        box.add_child(this._dot);
        box.add_child(text);
        this.actor.set_child(box);
        this.actor.connect('clicked', (_b, button) => {
            if (button === Clutter.BUTTON_SECONDARY)
                onMenu(this);
            else
                openTerminal(alias);
        });
    }

    resolved(r) {
        this.r = r;
        this._sub.text = Hosts.subtitle(r);
        this._dot.visible = !r.proxied;
    }

    online(up) {
        up ? this._dot.add_style_class_name('up') : this._dot.remove_style_class_name('up');
    }
}

export default class SshCardExtension extends Extension {
    enable() {
        this._home = GLib.get_home_dir();
        this._cancel = new Gio.Cancellable();
        this._card = new St.BoxLayout({style_class: 'beslintu-ssh-card', vertical: true,
            reactive: true});
        this._card.add_child(new St.Label({style_class: 'bssh-title', text: 'SSH'}));
        this._list = new St.BoxLayout({vertical: true, style_class: 'bssh-list'});
        this._card.add_child(this._list);
        this._more = new St.Button({style_class: 'bssh-more', x_align: Clutter.ActorAlign.END,
            can_focus: true, visible: false});
        this._more.connect('clicked', () => this._showMenu());
        this._card.add_child(this._more);
        this._hiddenPath = `${GLib.get_user_config_dir()}/beslintu/ssh-card-hidden`;
        this._hidden = [];
        this._card.hide();   // until there is a host
        this._rows = [];
        this._known = new Map();   // alias -> last `ssh -G` result
        global.window_group.add_child(this._card);

        this._signals = [
            [global.display, global.display.connect('restacked', () => this._restack())],
            // A new window (DING's among them) gets its marker a moment after
            // it appears, without always restacking: look again shortly after.
            [global.window_group, global.window_group.connect('child-added', () => this._restackSoon())],
            [global.display, global.display.connect('workareas-changed', () => this._place())],
            [Main.layoutManager, Main.layoutManager.connect('monitors-changed', () => this._place())],
            [Main.layoutManager._backgroundGroup,
                Main.layoutManager._backgroundGroup.connect('child-added', () => this._followStatusCard())],
        ];
        this._followStatusCard();
        this._restack();

        // ~/.ssh changes (config edited, an Include added): read again.
        this._monitor = Gio.File.new_for_path(`${this._home}/.ssh`).monitor_directory(
            Gio.FileMonitorFlags.NONE, null);
        this._monitor.connect('changed', () => this._reloadSoon());
        // The hidden list, also when another login changes it.
        GLib.mkdir_with_parents(GLib.path_get_dirname(this._hiddenPath), 0o700);
        this._hiddenMonitor = Gio.File.new_for_path(GLib.path_get_dirname(this._hiddenPath))
            .monitor_directory(Gio.FileMonitorFlags.NONE, null);
        this._hiddenMonitor.connect('changed', () => this._reloadSoon());
        this._reload();
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, CHECK_EVERY, () => {
            this._restack();
            this._check();
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        GLib.source_remove(this._timer);
        this._dialog?.destroy();
        if (this._soon)
            GLib.source_remove(this._soon);
        for (const id of this._restackIds ?? [])
            GLib.source_remove(id);
        this._restackIds = [];
        this._monitor.cancel();
        this._hiddenMonitor.cancel();
        this._cancel.cancel();
        this._unfollow();
        for (const [obj, id] of this._signals)
            obj.disconnect(id);
        this._card.destroy();
        this._card = this._list = this._rows = this._signals = this._monitor = null;
        this._more = this._hiddenMonitor = null;
        this._cancel = this._timer = this._soon = null;
    }

    // Under the status card when there is one (it changes height with the
    // disks mounted), else in its place.
    _followStatusCard() {
        const status = Main.layoutManager._backgroundGroup.get_children()
            .find(a => a.has_style_class_name?.('beslintu-status-card'));
        if (status !== this._status) {
            this._unfollow();
            this._status = status;
            this._statusIds = status ? ['notify::height', 'notify::visible', 'notify::y', 'destroy']
                .map(s => status.connect(s, () => s === 'destroy' ? this._lost() : this._place())) : [];
        }
        this._place();
    }

    _lost() {
        this._status = null;
        this._statusIds = [];
        this._place();
    }

    _unfollow() {
        for (const id of this._statusIds ?? [])
            this._status?.disconnect(id);
        this._statusIds = [];
        this._status = null;
    }

    _place() {
        const lm = Main.layoutManager;
        if (lm.primaryIndex < 0 || !this._card)
            return;
        const area = lm.getWorkAreaForMonitor(lm.primaryIndex);
        const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        let y = area.y + MARGIN * scale;
        if (this._status?.visible)
            y = this._status.y + this._status.height + GAP * scale;
        this._card.set_position(area.x + MARGIN * scale, y);
    }

    // DING's windows (one per monitor) are desktop-type where Mutter allows
    // it, and always carry DING's own `customJS_ding._keepAtBottom` marker.
    _restack() {
        const isDesktop = w => w && (w.get_window_type() === Meta.WindowType.DESKTOP ||
            w.customJS_ding?._keepAtBottom);
        // The window group's own children: DING's window isn't always in
        // global.get_window_actors() yet when it first appears.
        const top = global.window_group.get_children()
            .filter(a => a instanceof Meta.WindowActor && isDesktop(a.get_meta_window())).pop();
        global.window_group.set_child_above_sibling(this._card,
            top ?? Main.layoutManager._backgroundGroup);
    }

    _restackSoon() {
        this._restackIds ??= [];
        for (const ms of [200, 2000])
            this._restackIds.push(GLib.timeout_add(GLib.PRIORITY_LOW, ms, () => {
                this._restackIds.shift();
                if (this._card)
                    this._restack();
                return GLib.SOURCE_REMOVE;
            }));
    }

    _reloadSoon() {
        if (this._soon)
            GLib.source_remove(this._soon);
        this._soon = GLib.timeout_add(GLib.PRIORITY_LOW, 500, () => {
            this._soon = null;
            this._reload();
            return GLib.SOURCE_REMOVE;
        });
    }

    async _reload() {
        const cancel = this._cancel;
        try {
            const aliases = await readHosts(`${this._home}/.ssh/config`, this._home, cancel);
            this._hidden = Hosts.parseHidden(await readOpt(this._hiddenPath, cancel));
            this._aliases = aliases;
            const {shown, hidden} = Hosts.splitHidden(aliases, this._hidden);
            const rows = shown.map(a => new Row(a, row => this._rowMenu(row)));
            // Known hosts draw at once with their last address (the check
            // right after refreshes it); new ones are asked, all together,
            // since a host's home-address test can take a second.
            const fresh = await Promise.all(rows.map(row =>
                this._known.get(row.alias) ?? resolve(row.alias, cancel)));
            rows.forEach((row, i) => row.resolved(fresh[i]));
            if (cancel.is_cancelled())
                return;
            for (const old of this._rows)
                old.gone = true;
            this._list.destroy_all_children();
            this._rows = rows;
            for (const row of rows)
                this._list.add_child(row.actor);
            this._hiddenShown = hidden;
            this._more.label = `${Hosts.hiddenLabel(hidden.length)} ▾`;
            this._more.visible = hidden.length > 0;
            this._card.visible = aliases.length > 0;
            this._check();
        } catch (e) {
            if (!isCancel(e))
                console.warn(`Beslintu SSH card: ${e.message}`);
        }
    }

    _rowMenu(row) {
        const alias = row.alias;
        popup(row.actor, [
            [`Copy “ssh ${alias}”`, () => {
                St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, `ssh ${alias}`);
                Main.osdWindowManager.showAll(Gio.ThemedIcon.new('edit-copy-symbolic'),
                    `Copied “ssh ${alias}”`, null, null);
            }],
            ['Hide from card', () => this._saveHidden(Hosts.hide(this._hidden, alias))],
            ['Rename…', () => this._rename(alias)],
            ['Edit SSH hosts…', () => editConfig(this._home)],
        ]);
    }

    _rename(alias) {
        this._dialog = askName(alias, this._aliases ?? [], to => {
            try {
                renameInConfig(this._home, alias, to);
            } catch (e) {
                Main.notifyError(`Could not rename ${alias}`, e.message);
                return;
            }
            if (this._hidden.includes(alias))
                this._saveHidden(Hosts.renameHidden(this._hidden, alias, to));
            this._reloadSoon();
        });
        this._dialog.connect('destroy', () => (this._dialog = null));
    }

    _showMenu() {
        const hidden = this._hiddenShown ?? [];
        popup(this._more, [
            ...hidden.map(a => [`Show ${a}`, () => this._saveHidden(Hosts.show(this._hidden, a))]),
            ...(hidden.length > 1 ? [['Show all', () => this._saveHidden(hidden.reduce(Hosts.show, this._hidden))]] : []),
        ]);
    }

    async _saveHidden(list) {
        this._hidden = list;
        try {
            await Gio.File.new_for_path(this._hiddenPath).replace_contents_bytes_async(
                new GLib.Bytes(new TextEncoder().encode(Hosts.formatHidden(list))), null, false,
                Gio.FileCreateFlags.PRIVATE, null);
        } catch (e) {
            Main.notifyError('Could not save the hidden SSH hosts', e.message);
        }
        this._reloadSoon();
    }

    // Every minute: ask ssh again which address it would use (home or
    // Tailscale, spec 005), then whether that one answers.
    async _check() {
        const cancel = this._cancel;
        await Promise.all(this._rows.map(async row => {
            try {
                const r = await resolve(row.alias, cancel);
                if (cancel.is_cancelled())
                    return;
                this._known.set(row.alias, r);
                if (row.gone)
                    return;
                row.resolved(r);
                if (r.proxied)
                    return;
                const up = await reachable(r, cancel);
                if (!cancel.is_cancelled() && !row.gone)
                    row.online(up);
            } catch (e) {
                // Cancelled: the extension is going away.
            }
        }));
    }
}
