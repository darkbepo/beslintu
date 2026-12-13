// Beslintu clipboard history (spec 018): Super+V opens a list of the last 25
// copied texts and pictures; choosing one puts it back on the clipboard and
// pastes it into the window that had focus. Memory only: nothing is written
// to disk and the list is gone at log out. All decisions (what to keep, what
// is secret) live in history.js; this file watches the clipboard and draws.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import GdkPixbuf from 'gi://GdkPixbuf';
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';
import Pango from 'gi://Pango';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ModalDialog, State} from 'resource:///org/gnome/shell/ui/modalDialog.js';
import {ensureActorVisibleInScrollView} from 'resource:///org/gnome/shell/misc/animationUtils.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as H from './history.js';

const SHORTCUT = '<Super>v';
const CLIPBOARD = Meta.SelectionType.SELECTION_CLIPBOARD;
const THUMB = [160, 64];   // px, the largest a picture's thumbnail gets
const PASTE_DELAY = 250;
const RETRIES = 10, RETRY_MS = 200;   // Super+V grab after a keybinding change   // ms after the popup closes, so the window has focus again

// A picture's thumbnail, made once per item and dropped with it.
const thumbs = new WeakMap();
function thumbnail(item) {
    if (!thumbs.has(item)) {
        let content = null;
        try {
            const stream = Gio.MemoryInputStream.new_from_bytes(new GLib.Bytes(item.data));
            const pb = GdkPixbuf.Pixbuf.new_from_stream_at_scale(stream, ...THUMB, true, null);
            content = St.ImageContent.new_with_preferred_size(pb.width, pb.height);
            content.set_bytes(global.stage.context.get_backend().get_cogl_context(), pb.read_pixel_bytes(),
                pb.has_alpha ? Cogl.PixelFormat.RGBA_8888 : Cogl.PixelFormat.RGB_888,
                pb.width, pb.height, pb.rowstride);
        } catch (e) {
            console.warn(`Beslintu clipboard: no thumbnail: ${e.message}`);
        }
        thumbs.set(item, content);
    }
    return thumbs.get(item);
}

const HistoryDialog = GObject.registerClass(
class HistoryDialog extends ModalDialog {
    _init(ext) {
        super._init({styleClass: 'beslintu-clipboard'});
        this._ext = ext;
        const t = ext.texts;
        this.contentLayout.add_child(new St.Label({style_class: 'bcl-title', text: t.title}));
        this.contentLayout.add_child(new St.Label({style_class: 'bcl-hint', text: t.hint}));
        this._list = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL, style_class: 'bcl-list'});
        this._scroll = new St.ScrollView({style_class: 'bcl-scroll', child: this._list,
            hscrollbar_policy: St.PolicyType.NEVER, vscrollbar_policy: St.PolicyType.AUTOMATIC});
        this.contentLayout.add_child(this._scroll);
        this._empty = new St.Label({style_class: 'bcl-empty', text: t.empty, x_align: Clutter.ActorAlign.CENTER});
        this.contentLayout.add_child(this._empty);
        this._clear = this.addButton({label: t.clear, action: () => ext.clear()});
        this.addButton({label: t.close, action: () => this.close(), key: Clutter.KEY_Escape});
        this.refresh();
    }

    // Rebuilds the list; keeps the keyboard on row `focus` (an index).
    refresh(focus = 0) {
        this._list.destroy_all_children();
        const items = this._ext.history.items;
        for (const item of items)
            this._list.add_child(this._row(item));
        this._scroll.visible = items.length > 0;
        this._empty.visible = !items.length;
        this._clear.reactive = this._clear.can_focus = items.length > 0;
        const row = this._list.get_child_at_index(Math.min(focus, items.length - 1));
        this.setInitialKeyFocus(row ?? this._clear);
        if (this.state === State.OPENED || this.state === State.OPENING)
            (row ?? this.buttonLayout.get_last_child()).grab_key_focus();
    }

    _row(item) {
        const box = new St.BoxLayout({style_class: 'bcl-row-box', x_expand: true});
        if (item.kind === 'image') {
            const content = thumbnail(item);
            if (content) {
                const [, w, h] = content.get_preferred_size();
                box.add_child(new St.Widget({style_class: 'bcl-thumb', content, width: w, height: h}));
            }
            box.add_child(new St.Label({style_class: 'bcl-picture', text: this._ext.texts.picture,
                y_align: Clutter.ActorAlign.CENTER}));
        } else {
            const label = new St.Label({style_class: 'bcl-text', text: H.preview(item.text),
                x_expand: true, y_align: Clutter.ActorAlign.CENTER});
            label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            box.add_child(label);
        }
        const row = new St.Button({style_class: 'bcl-row', child: box, can_focus: true, x_expand: true,
            reactive: true});
        row.connect('clicked', () => this._ext.choose(item));
        row.connect('key-focus-in', () => ensureActorVisibleInScrollView(this._scroll, row));
        row.connect('key-press-event', (_a, event) => {
            const key = event.get_key_symbol();
            if (key !== Clutter.KEY_Delete && key !== Clutter.KEY_KP_Delete)
                return Clutter.EVENT_PROPAGATE;
            const index = this._list.get_children().indexOf(row);
            this._ext.history.remove(item.id);
            this.refresh(index);
            return Clutter.EVENT_STOP;
        });
        return row;
    }
});

export default class ClipboardExtension extends Extension {
    enable() {
        this.history = new H.History();
        this.texts = H.texts(GLib.get_language_names());
        this._cancel = new Gio.Cancellable();
        this._serial = 0;
        this._selection = global.display.get_selection();
        this._signals = [
            [this._selection, this._selection.connect('owner-changed', (s, type, source) => this._copied(s, type, source))],
            [global.display, global.display.connect('accelerator-activated', (_d, action) => {
                if (action === this._action)
                    this.toggle();
            })],
        ];
        // Super+V is free once GNOME's notifications keep only Super+M; until
        // then (or if a user gives it back to them) the grab waits. Mutter
        // frees the old binding a moment after the setting changes: retry a few times.
        this._shellKeys = new Gio.Settings({schema_id: 'org.gnome.shell.keybindings'});
        this._signals.push([this._shellKeys, this._shellKeys.connect('changed', () => {
            let tries = RETRIES;
            this._retry ??= GLib.timeout_add(GLib.PRIORITY_DEFAULT, RETRY_MS, () => {
                if (this._grab(--tries > 0))
                    return GLib.SOURCE_CONTINUE;
                this._retry = null;
                return GLib.SOURCE_REMOVE;
            });
        })]);
        this._action = Meta.KeyBindingAction.NONE;
        this._grab(false);
    }

    disable() {
        this._dialog?.popModal();
        this._dialog?.destroy();
        this._cancel.cancel();
        for (const [obj, id] of this._signals)
            obj.disconnect(id);
        for (const id of [this._retry, this._pasteTimer])
            if (id)
                GLib.source_remove(id);
        if (this._action !== Meta.KeyBindingAction.NONE) {
            Main.wm.allowKeybinding(Meta.external_binding_name_for_action(this._action), Shell.ActionMode.NONE);
            global.display.ungrab_accelerator(this._action);
        }
        this.history.clear();
        this.history = this.texts = this._cancel = this._selection = this._signals = this._shellKeys = null;
        this._dialog = this._retry = this._pasteTimer = this._keyboard = this._target = null;
        this._action = Meta.KeyBindingAction.NONE;
    }

    // Grabs Super+V; returns true when it is still taken and `again` asks for another try.
    _grab(again) {
        if (this._action !== Meta.KeyBindingAction.NONE)
            return false;
        this._action = global.display.grab_accelerator(SHORTCUT, Meta.KeyBindingFlags.NONE);
        if (this._action === Meta.KeyBindingAction.NONE) {
            if (!again)
                console.warn(`Beslintu clipboard: ${SHORTCUT} is taken; waiting for it to be free`);
            return again;
        }
        Main.wm.allowKeybinding(Meta.external_binding_name_for_action(this._action),
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW);
        return false;
    }

    // A new clipboard owner: read the part history.js asks for, at most
    // MAX_BYTES + 1 bytes, so a huge copy is never held whole.
    _copied(selection, type, source) {
        if (type !== CLIPBOARD)
            return;
        const serial = ++this._serial;
        if (!source)
            return;
        const mimetypes = selection.get_mimetypes(CLIPBOARD);
        const want = H.pick(mimetypes);
        if (!want)
            return;
        const out = Gio.MemoryOutputStream.new_resizable();
        selection.transfer_async(CLIPBOARD, want.mime, H.MAX_BYTES + 1, out, this._cancel, (s, res) => {
            try {
                s.transfer_finish(res);
                out.close(null);
            } catch (e) {
                return;   // the owner went away, or the extension was turned off
            }
            // Another copy came meanwhile: this answer may be from it, skip.
            if (serial !== this._serial || !this.history)
                return;
            const bytes = out.steal_as_bytes();
            if (bytes.get_size() > H.MAX_BYTES)
                return;
            const item = want.kind === 'text'
                ? H.textItem(new TextDecoder().decode(bytes.toArray()).replace(/\0+$/, ''))
                : H.imageItem(bytes);
            if (this.history.add(item, mimetypes))
                this._dialog?.refresh();
        });
    }

    toggle() {
        if (this._dialog) {
            this._dialog.close();
            return;
        }
        this._target = Main.overview.visible ? null : global.display.focus_window;
        this._dialog = new HistoryDialog(this);
        this._dialog.connect('destroy', () => {
            this._dialog = null;
        });
        if (!this._dialog.open())
            this._dialog.destroy();
    }

    clear() {
        this.history.clear();
        this._dialog?.refresh();
    }

    // Back on the clipboard, then pasted into the window that had focus.
    choose(item) {
        const target = this._target;
        this._dialog?.close();
        const clipboard = St.Clipboard.get_default();
        if (item.kind === 'text')
            clipboard.set_text(St.ClipboardType.CLIPBOARD, item.text);
        else
            clipboard.set_content(St.ClipboardType.CLIPBOARD, H.IMAGE_MIME, new GLib.Bytes(item.data));
        if (!target)
            return;
        if (this._pasteTimer)
            GLib.source_remove(this._pasteTimer);
        this._pasteTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, PASTE_DELAY, () => {
            this._pasteTimer = null;
            if (global.display.focus_window === target)
                this._paste(H.pasteKeys(target.get_wm_class()));
            return GLib.SOURCE_REMOVE;
        });
    }

    _paste(keys) {
        this._keyboard ??= Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
        const now = () => GLib.get_monotonic_time();
        const syms = keys.map(k => Clutter[`KEY_${k}`]);
        for (const s of syms)
            this._keyboard.notify_keyval(now(), s, Clutter.KeyState.PRESSED);
        for (const s of syms.reverse())
            this._keyboard.notify_keyval(now(), s, Clutter.KeyState.RELEASED);
    }
}
