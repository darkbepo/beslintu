// Beslintu Quick Menu: a tidier system menu (Quick Settings).
//
// Plain on/off toggles (a QuickToggle with no menu: Dark Style, Night Light,
// Do Not Disturb, Airplane Mode, Keep awake, Volume boost, ...) become round
// icon buttons, side by side under the big tiles. Hovering one, or moving to
// it with the keyboard, shows its name and subtitle in a small label. Tiles
// with a menu arrow (Wi-Fi, Bluetooth, Power Mode, ...) stay as they are.
//
// How: GNOME lays the menu out in a 2-column grid. This turns it into an
// 8-column grid where everything GNOME placed keeps its width (a 1-column
// tile spans 4, a full row spans 8) and a plain toggle spans 1. The toggles
// are moved, in their own order, to just after the last tile, so they share
// rows. The grid's width is kept as it was, so the menu doesn't grow.
//
// It also calls GSConnect's tile and menu "Devices".
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {QuickToggle} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const SCALE = 4; // grid columns per original column
const GSCONNECT = 'GSConnectServiceIndicator';
const DEVICES = 'Devices';

export default class QuickMenuExtension extends Extension {
    enable() {
        this._menu = Main.panel.statusArea.quickSettings.menu;
        this._grid = this._menu._grid;
        this._layout = this._grid.layout_manager;
        this._cols = this._layout.nColumns;
        this._compact = new Set();
        this._renamed = new Set();

        const layout = this._layout, cols = this._cols;
        const span = (container, child) =>
            layout.get_child_meta(container, child).columnSpan;
        layout._getColSpan = (container, child) => this._isCompact(child)
            ? 1 : Math.clamp(span(container, child) * SCALE, 1, layout.nColumns);
        // GNOME's width: widest item per original column, times the original
        // columns. Spread over the new columns so the menu keeps that width.
        layout._getMaxChildWidth = container => {
            let [min, nat] = [0, 0];
            for (const child of container) {
                if (child === layout._overlay || this._isCompact(child))
                    continue;
                const [cMin, cNat] = child.get_preferred_width(-1);
                const s = Math.clamp(span(container, child), 1, cols);
                min = Math.max(min, cMin / s);
                nat = Math.max(nat, cNat / s);
            }
            const n = layout.nColumns, gap = layout.column_spacing;
            const spread = w => Math.max(0, (cols * w - (n - cols) * gap) / n);
            return [spread(min), spread(nat)];
        };
        layout.nColumns = cols * SCALE;

        this._label = new St.Label({style_class: 'dash-label', visible: false});
        Main.layoutManager.uiGroup.add_child(this._label);
        this._menu.connectObject('open-state-changed', () => this._hideLabel(), this);

        // Items come and go as other extensions start; GNOME sets an item's
        // span just after adding it, so look at it once that's done.
        this._grid.connectObject('child-added', () => this._queueSync(), this);
        this._sync();
        layout.layout_changed();
    }

    disable() {
        if (this._idle)
            GLib.source_remove(this._idle);
        this._idle = 0;
        this._grid.disconnectObject(this);
        this._menu.disconnectObject(this);
        for (const toggle of this._compact)
            this._uncompact(toggle);
        for (const toggle of this._renamed)
            this._rename(toggle, 'GSConnect');
        delete this._layout._getColSpan;
        delete this._layout._getMaxChildWidth;
        this._layout.nColumns = this._cols;
        this._layout.layout_changed();
        this._label.destroy();
        this._menu = this._grid = this._layout = this._label = null;
        this._compact = this._renamed = null;
    }

    _isCompact(child) {
        return child instanceof QuickToggle && !child.menu;
    }

    // GSConnect's tile, by its class name; by its title as well, in case
    // a GSConnect version names its class differently.
    _isGSConnect(child) {
        return child.constructor.$gtype.name === GSCONNECT ||
            (child.menu && child.title === 'GSConnect');
    }

    _queueSync() {
        this._idle ||= GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            this._idle = 0;
            this._sync();
            return GLib.SOURCE_REMOVE;
        });
    }

    _sync() {
        const children = this._grid.get_children()
            .filter(c => c !== this._layout._overlay);
        for (const child of children) {
            if (this._isCompact(child) && !this._compact.has(child))
                this._makeCompact(child);
            if (this._isGSConnect(child) && !this._renamed.has(child)) {
                this._renamed.add(child);
                child.connectObject('destroy', () => this._renamed?.delete(child), this);
                this._rename(child, DEVICES);
            }
        }

        // The toggles go right after the last tile (an item GNOME placed in
        // one column), keeping their order.
        const tiles = children.filter(c => !this._isCompact(c) &&
            this._layout.get_child_meta(this._grid, c).columnSpan < this._cols);
        let after = tiles.at(-1);
        if (!after)
            return;
        for (const child of children.filter(c => this._compact.has(c))) {
            if (child.get_previous_sibling() !== after)
                this._grid.set_child_above_sibling(child, after);
            after = child;
        }
    }

    _rename(toggle, title) {
        toggle.title = title;
        if (toggle.menu?._headerTitle)
            toggle.menu._headerTitle.text = title;
    }

    _makeCompact(toggle) {
        this._compact.add(toggle);
        toggle.add_style_class_name('beslintu-compact');
        toggle._title?.get_parent()?.hide();
        toggle._box?.set({x_align: Clutter.ActorAlign.CENTER});
        toggle._icon?.set({x_align: Clutter.ActorAlign.CENTER, x_expand: true});
        // Its title is hidden now; screen readers still read it.
        toggle._beslintuName ??= toggle.bind_property('title', toggle,
            'accessible-name', GObject.BindingFlags.SYNC_CREATE);
        // As tall as it is wide, so it's round.
        toggle.connectObject(
            'notify::width', () => {
                if (Math.abs(toggle.height - toggle.width) > 0.5)
                    toggle.height = toggle.width;
            },
            'notify::hover', () => this._syncLabel(toggle),
            'key-focus-in', () => this._syncLabel(toggle),
            'key-focus-out', () => this._syncLabel(toggle),
            'notify::title', () => this._syncLabel(toggle),
            'notify::subtitle', () => this._syncLabel(toggle),
            'destroy', () => {
                this._compact?.delete(toggle);
                if (this._labelFor === toggle)
                    this._hideLabel();
            },
            this);
    }

    _uncompact(toggle) {
        toggle.disconnectObject(this);
        toggle.remove_style_class_name('beslintu-compact');
        toggle._title?.get_parent()?.show();
        toggle._box?.set({x_align: Clutter.ActorAlign.FILL});
        toggle._icon?.set({x_align: Clutter.ActorAlign.FILL, x_expand: false});
        toggle.height = -1;
    }

    _syncLabel(toggle) {
        if (!toggle.mapped || !(toggle.hover || toggle.has_key_focus())) {
            if (this._labelFor === toggle)
                this._hideLabel();
            return;
        }
        this._labelFor = toggle;
        const label = this._label;
        label.text = toggle.subtitle ? `${toggle.title} · ${toggle.subtitle}` : toggle.title ?? '';
        label.show();
        Main.layoutManager.uiGroup.set_child_above_sibling(label, null);

        // Centred above the button, kept on its monitor.
        const [x, y] = toggle.get_transformed_position();
        const [w] = toggle.get_transformed_size();
        const [, lw] = label.get_preferred_width(-1);
        const [, lh] = label.get_preferred_height(-1);
        const mon = Main.layoutManager.findMonitorForActor(toggle) ?? Main.layoutManager.primaryMonitor;
        const gap = 6;
        let lx = Math.round(x + (w - lw) / 2);
        lx = Math.clamp(lx, mon.x, mon.x + mon.width - lw);
        let ly = Math.round(y - lh - gap);
        if (ly < mon.y)
            ly = Math.round(y + toggle.get_transformed_size()[1] + gap);
        label.set_position(lx, ly);
    }

    _hideLabel() {
        this._labelFor = null;
        this._label?.hide();
    }
}
