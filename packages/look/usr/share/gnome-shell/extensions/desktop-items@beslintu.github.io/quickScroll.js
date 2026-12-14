// Beslintu: Quick Settings scrolls when it is taller than the screen. GNOME
// caps the menu at the work area's height, but its grid cannot shrink, so on
// a small screen (the Ally: 1280x720 with Dash to Panel at the bottom) a
// tall menu, or one with the power submenu open, ran off the top (GNOME's
// max-height sits on an outer actor that doesn't limit the grid). The grid
// goes into a scroll view inside the menu, capped at the work area minus the
// menu's frame each time it opens; disable puts it back.
import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export class QuickScroll {
    enable() {
        const menu = Main.panel.statusArea.quickSettings?.menu;
        const grid = menu?._grid;
        if (!grid || grid.get_parent() !== menu.box)
            return;
        this._menu = menu;
        this._view = new St.ScrollView({
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            overlay_scrollbars: true,
            x_expand: true,
            y_expand: true,
        });
        this._viewport = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL});
        this._view.set_child(this._viewport);
        menu.box.remove_child(grid);
        this._viewport.add_child(grid);
        menu.box.add_child(this._view);
        // Opening a menu starts at the top, where the power submenu opens.
        this._openId = menu.connect('open-state-changed', (_m, open) => {
            if (!open)
                return;
            this._cap();
            this._view.vadjustment.value = 0;
        });
    }

    _cap() {
        const lm = Main.layoutManager;
        const work = lm.getWorkAreaForMonitor(lm.primaryIndex);
        const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        this._view.style = null;
        const [, view] = this._view.get_preferred_height(-1);
        const [, all] = this._menu._boxPointer.get_preferred_height(-1);
        const frame = all - view + this._menu.actor.margin_top + this._menu.actor.margin_bottom;
        const max = Math.floor((work.height - frame) / scale) - 8;
        this._view.style = `max-height: ${Math.max(max, 100)}px;`;
    }

    disable() {
        if (!this._menu)
            return;
        const grid = this._menu._grid;
        this._menu.disconnect(this._openId);
        this._viewport.remove_child(grid);
        this._menu.box.remove_child(this._view);
        this._view.destroy();
        this._menu.box.add_child(grid);
        this._menu = this._view = this._viewport = null;
    }
}
