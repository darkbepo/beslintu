// Beslintu Quick Menu: a tidier system menu (Quick Settings).
//
// Plain on/off toggles (a QuickToggle with no menu: Dark Style, Night Light,
// Do Not Disturb, Airplane Mode, Keep awake, Volume boost, ...) become round
// icon buttons, side by side under the big tiles. Hovering one, or moving to
// it with the keyboard, shows its name and subtitle in a small label. Tiles
// with a menu arrow (Wi-Fi, Bluetooth, Power Mode, ...) stay as they are.
//
// How: GNOME lays the menu out in a 2-column grid. This makes it an 8-column
// grid where everything GNOME placed keeps its width (a 1-column tile spans
// 4, a full row spans 8) and a plain toggle spans 1. The layout's rows are
// built with the toggles, in their own order, on rows of their own right
// after the last tile; the actors themselves aren't moved. Their rows are as
// tall as one column is wide, so they're round. The grid's width stays as it
// was, so the menu doesn't grow.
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
const OVERRIDES = ['_getColSpan', '_getMaxChildWidth', '_getRows', '_getRowHeight'];

export default class QuickMenuExtension extends Extension {
    enable() {
        this._menu = Main.panel.statusArea.quickSettings.menu;
        this._grid = this._menu._grid;
        this._layout = this._grid.layout_manager;
        this._cols = this._layout.nColumns;
        this._compact = new Set();
        this._renamed = new Set();

        const layout = this._layout, cols = this._cols, grid = this._grid;
        const compact = c => this._isCompact(c);
        const span = (container, child) =>
            layout.get_child_meta(container, child).columnSpan;
        const gnomeRowHeight = layout._getRowHeight;

        layout._getColSpan = (container, child) => compact(child)
            ? 1 : Math.clamp(span(container, child) * SCALE, 1, layout.nColumns);

        // GNOME's width: widest item per original column, times the original
        // columns. Spread over the new columns so the menu keeps that width.
        layout._getMaxChildWidth = container => {
            let [min, nat] = [0, 0];
            for (const child of container) {
                if (child === layout._overlay || compact(child))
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

        // GNOME's rows (fill a row, wrap when the next item doesn't fit), with
        // the toggles taken out and put on rows of their own after the last
        // tile (an item GNOME placed in one column).
        layout._getRows = container => {
            const items = [...container].filter(c => c.visible && c !== layout._overlay);
            const toggles = items.filter(compact);
            const rest = items.filter(c => !compact(c));
            const lastTile = rest.findLastIndex(c => span(container, c) < cols);
            const order = [...rest.slice(0, lastTile + 1), ...toggles, ...rest.slice(lastTile + 1)];

            const rows = [];
            let row = null, used = 0, prev = null;
            for (const child of order) {
                const s = layout._getColSpan(container, child);
                if (!row || used + s > layout.nColumns || compact(child) !== compact(prev)) {
                    row = [];
                    rows.push(row);
                    used = 0;
                }
                row.push(child);
                used += s;
                prev = child;
            }
            return rows;
        };

        // A row of toggles is as tall as a column is wide.
        layout._getRowHeight = children => {
            if (children.length && children.every(compact) && grid.width > 0) {
                const n = layout.nColumns;
                const w = Math.floor((grid.width - (n - 1) * layout.column_spacing) / n);
                return [w, w];
            }
            return gnomeRowHeight.call(layout, children);
        };

        layout.nColumns = cols * SCALE;

        this._label = new St.Label({style_class: 'dash-label', visible: false});
        Main.layoutManager.uiGroup.add_child(this._label);
        this._menu.connectObject('open-state-changed', () => this._hideLabel(), this);

        // Items come and go as other extensions start; GNOME sets an item's
        // span just after adding it, so look at it once that's done. The
        // toggles' row height follows the grid's width.
        grid.connectObject(
            'child-added', () => this._queueSync(),
            'notify::width', () => layout.layout_changed(),
            this);
        this._sync();
    }

    disable() {
        if (this._idle)
            GLib.source_remove(this._idle);
        this._idle = 0;
        this._grid.disconnectObject(this);
        this._menu.disconnectObject(this);
        for (const toggle of this._compact)
            this._uncompact(toggle);
        for (const toggle of this._renamed) {
            toggle.disconnectObject(this);
            this._rename(toggle, 'GSConnect');
        }
        for (const name of OVERRIDES)
            delete this._layout[name];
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
            (!!child.menu && child.title === 'GSConnect');
    }

    _queueSync() {
        this._idle ||= GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            this._idle = 0;
            this._sync();
            return GLib.SOURCE_REMOVE;
        });
    }

    _sync() {
        for (const child of this._grid.get_children()) {
            if (this._isCompact(child) && !this._compact.has(child))
                this._makeCompact(child);
            if (this._isGSConnect(child) && !this._renamed.has(child)) {
                this._renamed.add(child);
                child.connectObject('destroy', () => this._renamed?.delete(child), this);
                this._rename(child, DEVICES);
            }
        }
        this._layout.layout_changed();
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
        toggle._beslintuName = toggle.bind_property('title', toggle,
            'accessible-name', GObject.BindingFlags.SYNC_CREATE);
        toggle.connectObject(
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
        toggle._beslintuName?.unbind();
        delete toggle._beslintuName;
        toggle.remove_style_class_name('beslintu-compact');
        toggle._title?.get_parent()?.show();
        toggle._box?.set({x_align: Clutter.ActorAlign.FILL});
        toggle._icon?.set({x_align: Clutter.ActorAlign.FILL, x_expand: false});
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

        // Centred above the button (below it if there's no room), kept on
        // its monitor.
        const [x, y] = toggle.get_transformed_position();
        const [w, h] = toggle.get_transformed_size();
        const [, lw] = label.get_preferred_width(-1);
        const [, lh] = label.get_preferred_height(-1);
        const mon = Main.layoutManager.findMonitorForActor(toggle) ?? Main.layoutManager.primaryMonitor;
        const gap = 6;
        const lx = Math.clamp(Math.round(x + (w - lw) / 2), mon.x, mon.x + mon.width - lw);
        let ly = Math.round(y - lh - gap);
        if (ly < mon.y)
            ly = Math.round(y + h + gap);
        label.set_position(lx, ly);
    }

    _hideLabel() {
        this._labelFor = null;
        this._label?.hide();
    }
}
