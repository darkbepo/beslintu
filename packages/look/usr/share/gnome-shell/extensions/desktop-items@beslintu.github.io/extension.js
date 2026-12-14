// Beslintu desktop items (spec 022): Super+Shift+D, or the Desktop Items
// tile in the system menu, hides Ubuntu's desktop icons and Beslintu's
// desktop cards so only the wallpaper shows; again brings them back. Hidden
// is remembered (items-hidden). While hidden, a right-click on the desktop
// opens GNOME's own background menu, which then offers Show Desktop Items.
// Which actors count and how they look live in items.js.
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {QuickToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as I from './items.js';
import {QuickScroll} from './quickScroll.js';

const SCHEMA = 'org.gnome.shell.extensions.beslintu-desktop';
const KEY = 'items-hidden', SHORTCUT = 'toggle-items';
const FADE = 200;   // ms
const LATER = [200, 2000];   // ms after a new window: DING's marker and map animation come late

const ItemsToggle = GObject.registerClass(
class ItemsToggle extends QuickToggle {
    _init(settings) {
        super._init({title: 'Desktop Items', iconName: 'user-desktop-symbolic', toggleMode: false});
        this.add_style_class_name('beslintu-desktop-items');
        this._settings = settings;
        this.connect('clicked', () => settings.set_boolean(KEY, !settings.get_boolean(KEY)));
        this.sync();
    }

    sync() {
        const t = I.tile(this._settings.get_boolean(KEY));
        this.checked = t.checked;
        this.subtitle = t.subtitle;
    }
});

export default class DesktopItemsExtension extends Extension {
    enable() {
        this._settings = this.getSettings(SCHEMA);
        this._timers = new Set();
        this._entries = new Map();   // background menu -> [item, separator]
        this._bgSignals = new Map();   // background manager -> signal id

        this._toggle = new ItemsToggle(this._settings);
        this._indicator = new SystemIndicator();
        this._indicator.quickSettingsItems.push(this._toggle);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
        this._scroll = new QuickScroll();
        this._scroll.enable();

        Main.wm.addKeybinding(SHORTCUT, this._settings, Meta.KeyBindingFlags.NONE,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
            () => this._settings.set_boolean(KEY, !this._settings.get_boolean(KEY)));

        const bg = Main.layoutManager._backgroundGroup;
        this._signals = [
            [this._settings, this._settings.connect(`changed::${KEY}`, () => this._changed())],
            [global.window_group, global.window_group.connect('child-added', () => this._applySoon())],
            [bg, bg.connect('child-added', () => this._applySoon())],
            [global.display, global.display.connect('restacked', () => this._apply(false))],
            [Main.layoutManager, Main.layoutManager.connect('monitors-changed', () => this._addMenuEntries())],
        ];
        this._addMenuEntries();
        this._apply(false);
    }

    disable() {
        for (const id of this._timers)
            GLib.source_remove(id);
        Main.wm.removeKeybinding(SHORTCUT);
        for (const [obj, id] of this._signals)
            obj.disconnect(id);
        for (const [mgr, id] of this._bgSignals)
            mgr.disconnect(id);
        for (const [menu, items] of this._entries) {
            menu.disconnect(items.destroyId);
            items.forEach(i => i.destroy());
        }
        for (const a of this._items())
            this._set(a, false, false);
        this._scroll.disable();
        this._scroll = null;
        this._indicator.quickSettingsItems.forEach(i => i.destroy());
        this._indicator.destroy();
        this._indicator = this._toggle = this._settings = this._signals = null;
        this._timers = this._entries = this._bgSignals = null;
    }

    _changed() {
        this._toggle.sync();
        this._syncMenuEntries();
        this._apply(true);
    }

    // Every desktop item now on screen: DING's windows and the cards, both
    // those in the window group (SSH card) and the background group (status card).
    _items() {
        const classes = a => a.get_style_class_name?.()?.split(/\s+/) ?? [];
        const out = [];
        for (const a of global.window_group.get_children()) {
            if (a instanceof Meta.WindowActor) {
                const w = a.get_meta_window();
                if (w && I.isIconWindow({type: w.get_window_type() === Meta.WindowType.DESKTOP ? 'desktop' : 'other',
                    dingMarker: !!w.customJS_ding?._keepAtBottom}))
                    out.push(a);
            } else if (I.isCard(classes(a))) {
                out.push(a);
            }
        }
        for (const a of Main.layoutManager._backgroundGroup.get_children())
            if (I.isCard(classes(a)))
                out.push(a);
        return out;
    }

    // Brings every item to the current state; `fade` only when the state
    // itself changed. An item already in that state is left alone, so a
    // restack during a fade doesn't cut it short; a hidden window that
    // something else made opaque again (Mutter's map animation) is hidden again.
    _apply(fade) {
        const hidden = this._settings.get_boolean(KEY);
        for (const a of this._items()) {
            const stale = hidden
                ? a._beslintuHidden !== true || (a.opacity !== 0 && !a.get_transition('opacity'))
                : a._beslintuHidden === true;
            if (stale)
                this._set(a, hidden, fade);
        }
    }

    _set(actor, hidden, fade) {
        const look = I.look(hidden);
        actor._beslintuHidden = hidden;
        actor.remove_transition('opacity');
        if (!look.clipped)
            actor.remove_clip();
        const done = () => {
            if (look.clipped && actor._beslintuHidden)
                actor.set_clip(0, 0, 0, 0);
        };
        if (fade) {
            actor.ease({opacity: look.opacity, duration: FADE, mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onComplete: done});
        } else {
            actor.opacity = look.opacity;
            done();
        }
        if (!hidden)
            delete actor._beslintuHidden;
    }

    _applySoon() {
        for (const ms of LATER) {
            const id = GLib.timeout_add(GLib.PRIORITY_LOW, ms, () => {
                this._timers.delete(id);
                this._apply(false);
                return GLib.SOURCE_REMOVE;
            });
            this._timers.add(id);
        }
    }

    // "Show Desktop Items" at the top of GNOME's background menu on every
    // screen, also on background actors made later (a new wallpaper, a new
    // screen): the layout manager makes the menu first, then we add to it.
    _addMenuEntries() {
        for (const mgr of Main.layoutManager._bgManagers ?? []) {
            if (!this._bgSignals.has(mgr))
                this._bgSignals.set(mgr, mgr.connect('changed', () => this._addMenuEntry(mgr.backgroundActor)));
            this._addMenuEntry(mgr.backgroundActor);
        }
        for (const [mgr, id] of this._bgSignals) {
            if (!Main.layoutManager._bgManagers.includes(mgr)) {
                mgr.disconnect(id);
                this._bgSignals.delete(mgr);
            }
        }
    }

    _addMenuEntry(actor) {
        const menu = actor?._backgroundMenu;
        if (!menu || this._entries.has(menu))
            return;
        const item = menu.addAction('Show Desktop Items', () => this._settings.set_boolean(KEY, false));
        menu.moveMenuItem(item, 0);
        const sep = new PopupMenu.PopupSeparatorMenuItem();
        menu.addMenuItem(sep, 1);
        const items = [item, sep];
        items.destroyId = menu.connect('destroy', () => this._entries.delete(menu));
        this._entries.set(menu, items);
        this._syncMenuEntries();
    }

    _syncMenuEntries() {
        const shown = I.menuEntryVisible(this._settings.get_boolean(KEY));
        for (const items of this._entries.values())
            items.forEach(i => (i.visible = shown));
    }
}
