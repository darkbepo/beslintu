// Ally Control Center (beslintu-handheld, spec 021): one window with a
// sidebar of pages. Performance: Manual on or off, Manual's power limit on
// battery and plugged in, its fan curve, CPU boost and the memory given to the
// graphics (used after a restart, with a Restart button). Controller (spec
// 024): Automatic, Desktop or Game (the setting org.beslintu.handheld
// controller-mode, which the controller helper follows) and what the buttons
// do in desktop mode.
//
// Performance keeps no settings of its own: it reads the handheld helper's
// /run/beslintu-handheld/status.json (on change and every 5 s) and runs
// `pkexec /usr/lib/beslintu/handheld/handheld ...` for every change (polkit
// lets the active local user do that without a password). What to show lives
// in model.js, tested with gjs.
//
//   ally-control-center [--toggle]
// --toggle (the Armoury Crate button) closes the window when it is in front,
// otherwise opens it or brings it to the front; the handheld Shell extension
// does that when it runs, since Wayland lets only the shell raise a window.
//
// Tests only: BESLINTU_HANDHELD_STATUS and BESLINTU_HANDHELD_CMD replace the
// status file and the helper; BESLINTU_ACC_REPORT names a file that gets a
// line for each status shown; BESLINTU_ACC_FOCUS gives a widget the focus.
import Adw from 'gi://Adw?version=1';
import Gtk from 'gi://Gtk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import PangoCairo from 'gi://PangoCairo';
import system from 'system';
import * as M from './model.js';

Gio._promisify(Gio.File.prototype, 'load_contents_async');
Gio._promisify(Gio.Subprocess.prototype, 'wait_async');

const APP_ID = 'org.beslintu.AllyControlCenter';
const POLL = 5;            // s between status reads while the window is open
const SEND_AFTER = 600;    // ms after the last slider move before the helper runs
const TEMPS = [20, 90];    // °C shown on the fan curve's axis

function report(line) {
    const path = GLib.getenv('BESLINTU_ACC_REPORT');
    if (!path)
        return;
    try {
        const f = Gio.File.new_for_path(path);
        const out = f.append_to(Gio.FileCreateFlags.NONE, null);
        out.write_all(new TextEncoder().encode(`${line}\n`), null);
        out.close(null);
    } catch (e) {
        console.warn(`Ally Control Center: report: ${e.message}`);
    }
}

// The fan curve: a graph whose points are dragged up or down. A touch
// anywhere takes the point of that temperature and moves it to the finger;
// the graph keeps the touch, so the page doesn't scroll instead.
class CurveEditor {
    constructor(onChanged) {
        this.curve = null;
        this._onChanged = onChanged;
        this._drag = null;
        this.widget = new Gtk.DrawingArea({content_height: 240, hexpand: true, name: 'fan-curve',
            margin_top: 6, margin_bottom: 6});
        this.widget.set_draw_func((_a, cr, w, h) => {
            try {
                this._draw(cr, w, h);
            } finally {
                cr.$dispose();
            }
        });
        this.widget.update_property([Gtk.AccessibleProperty.LABEL], ['Fan curve']);
        const g = new Gtk.GestureDrag();
        g.connect('drag-begin', (gesture, x, y) => {
            if (this._begin(x, y))
                gesture.set_state(Gtk.EventSequenceState.CLAIMED);
        });
        g.connect('drag-update', (_g, dx, dy) => this._update(dy));
        g.connect('drag-end', () => this._end());
        this.widget.add_controller(g);
    }

    set(curve) {
        if (this._drag)
            return;   // don't move a point from under a finger
        this.curve = curve;
        this.widget.queue_draw();
    }

    _box() {
        const w = this.widget.get_width(), h = this.widget.get_height();
        return {l: 44, r: w - 16, t: 12, b: h - 26};
    }

    _xy([t, p]) {
        const b = this._box();
        return [b.l + (b.r - b.l) * (t - TEMPS[0]) / (TEMPS[1] - TEMPS[0]), b.b - (b.b - b.t) * p / 100];
    }

    _begin(x, y) {
        const b = this._box();
        const t = TEMPS[0] + (TEMPS[1] - TEMPS[0]) * (x - b.l) / (b.r - b.l);
        const i = M.pointAt(this.curve, t);
        if (i === null)
            return false;
        this._drag = {i, y0: y};
        this._update(0);    // the point jumps to the finger
        return true;
    }

    _update(dy) {
        if (!this._drag)
            return;
        const b = this._box();
        const pct = 100 * (b.b - (this._drag.y0 + dy)) / (b.b - b.t);
        this.curve = M.dragCurve(this.curve, this._drag.i, pct);
        this.widget.queue_draw();
    }

    _end() {
        if (!this._drag)
            return;
        this._drag = null;
        this._onChanged(this.curve);
    }

    _text(cr, s, x, y, alpha) {
        const layout = this.widget.create_pango_layout(s);
        const [, logical] = layout.get_pixel_extents();
        const fg = this.widget.get_color();
        cr.setSourceRGBA(fg.red, fg.green, fg.blue, alpha);
        cr.moveTo(x - logical.width / 2, y - logical.height / 2);
        PangoCairo.show_layout(cr, layout);
    }

    _draw(cr, w, h) {
        const b = this._box();
        const fg = this.widget.get_color();
        const accent = Adw.StyleManager.get_default().get_accent_color_rgba();
        cr.setLineWidth(1);
        for (let p = 0; p <= 100; p += 25) {
            const y = b.b - (b.b - b.t) * p / 100;
            cr.setSourceRGBA(fg.red, fg.green, fg.blue, 0.12);
            cr.moveTo(b.l, y);
            cr.lineTo(b.r, y);
            cr.stroke();
            this._text(cr, `${p} %`, 22, y, 0.6);
        }
        for (let t = 30; t <= 90; t += 10)
            this._text(cr, `${t} °C`, this._xy([t, 0])[0], h - 12, 0.6);
        if (!this.curve)
            return;
        cr.setSourceRGBA(accent.red, accent.green, accent.blue, 1);
        cr.setLineWidth(3);
        this.curve.forEach((pt, i) => {
            const [x, y] = this._xy(pt);
            if (i === 0)
                cr.moveTo(b.l, y);
            cr.lineTo(x, y);
        });
        cr.lineTo(b.r, this._xy(this.curve[this.curve.length - 1])[1]);
        cr.stroke();
        this.curve.forEach((pt, i) => {
            const [x, y] = this._xy(pt);
            cr.arc(x, y, this._drag?.i === i ? 11 : 8, 0, 2 * Math.PI);
            cr.fill();
        });
    }
}

class PerformancePage {
    constructor(win) {
        this._win = win;
        this._syncing = false;
        this._timers = {};
        this._model = {available: false};

        this.page = new Adw.PreferencesPage();

        const manual = new Adw.PreferencesGroup({title: 'Manual',
            description: 'The Performance mode with your own power limit and fan curve. ' +
                'Choosing another mode in the system menu leaves it.'});
        this._manual = new Adw.SwitchRow({title: 'Manual', name: 'manual'});
        this._manual.connect('notify::active', () => !this._syncing && this._run(M.manualArgs(this._manual.active)));
        manual.add(this._manual);
        this.page.add(manual);

        // Spec 027: saved profiles of the settings below.
        const profiles = new Adw.PreferencesGroup({title: 'Profiles',
            description: 'Save the settings below under a name, and switch between them here or in the ' +
                'system menu. Changes go into the chosen profile.'});
        const save = new Gtk.Button({label: 'Save as New…', valign: Gtk.Align.CENTER, css_classes: ['flat'], name: 'profile-save'});
        save.connect('clicked', () => this._askName('Save as New Profile', '', 'Save',
            name => this._run(['profile', 'save', name])));
        profiles.set_header_suffix(save);
        this._profileList = new Gtk.StringList();
        this._profile = new Adw.ComboRow({title: 'Profile', model: this._profileList, name: 'profile'});
        this._profile.connect('notify::selected', () => {
            const name = this._profileNames?.[this._profile.selected];
            if (!this._syncing && name !== undefined && name !== this._model.profile)
                this._run(['profile', 'use', name]);
        });
        this._rename = new Gtk.Button({icon_name: 'document-edit-symbolic', valign: Gtk.Align.CENTER,
            css_classes: ['flat'], tooltip_text: 'Rename', name: 'profile-rename'});
        this._rename.connect('clicked', () => {
            const old = this._model.profile;
            if (old)
                this._askName('Rename Profile', old, 'Rename', name => this._run(['profile', 'rename', old, name]));
        });
        this._delete = new Gtk.Button({icon_name: 'user-trash-symbolic', valign: Gtk.Align.CENTER,
            css_classes: ['flat'], tooltip_text: 'Delete', name: 'profile-delete'});
        this._delete.connect('clicked', () => this._confirmDelete(this._model.profile));
        this._profile.add_suffix(this._rename);
        this._profile.add_suffix(this._delete);
        this._noProfiles = new Adw.ActionRow({title: 'No profiles yet', subtitle: 'Set things up below, then Save as New.'});
        profiles.add(this._profile);
        profiles.add(this._noProfiles);
        this.page.add(profiles);

        const limits = new Adw.PreferencesGroup({title: 'Power limit',
            description: 'How much power the processor may use while Manual is on.'});
        this._limit = {};
        for (const [source, title] of [['battery', 'On battery'], ['plugged', 'Plugged in']]) {
            const scale = new Gtk.Scale({
                adjustment: new Gtk.Adjustment({lower: 7, upper: 30, step_increment: 1, page_increment: 5}),
                digits: 0, round_digits: 0, draw_value: true, value_pos: Gtk.PositionType.RIGHT,
                hexpand: true, width_request: 260, valign: Gtk.Align.CENTER, name: `${source}-limit`,
            });
            scale.set_format_value_func((_s, v) => `${Math.round(v)} W`);
            scale.update_property([Gtk.AccessibleProperty.LABEL], [`Power limit ${title.toLowerCase()}`]);
            scale.connect('value-changed', () => !this._syncing && this._later(source,
                () => this._run(M.limitArgs(source, scale.get_value()))));
            const row = new Adw.ActionRow({title});
            row.add_suffix(scale);
            limits.add(row);
            this._limit[source] = {scale, row};
        }
        this.page.add(limits);

        this._fans = new Adw.PreferencesGroup({title: 'Fan curve',
            description: 'Fan speed by temperature while Manual is on. Drag a point; ' +
                'hotter is never slower, and the fans run at full speed by 85 °C.'});
        const reset = new Gtk.Button({label: 'Reset', valign: Gtk.Align.CENTER, css_classes: ['flat']});
        reset.connect('clicked', () => this._model.curveDefault &&
            this._run(['fan-curve', M.curveArg(this._model.curveDefault)]));
        this._fans.set_header_suffix(reset);
        this._curve = new CurveEditor(curve => this._run(['fan-curve', M.curveArg(curve)]));
        const frame = new Gtk.Frame({child: this._curve.widget, css_classes: ['view']});
        this._fans.add(frame);
        this.page.add(this._fans);

        const cpu = new Adw.PreferencesGroup({title: 'Processor'});
        this._boost = new Adw.SwitchRow({title: 'CPU boost', name: 'boost',
            subtitle: 'Higher clock speeds in short bursts. Off saves power in light games.'});
        this._boost.connect('notify::active', () => !this._syncing && this._run(['boost', this._boost.active ? 'on' : 'off']));
        cpu.add(this._boost);
        this.page.add(cpu);

        const gpu = new Adw.PreferencesGroup({title: 'Graphics memory',
            description: 'Memory set aside for the graphics. More helps some games; the rest stays for everything else.'});
        this._gpuList = new Gtk.StringList();
        this._gpu = new Adw.ComboRow({title: 'Memory for the graphics', subtitle: 'Used after a restart',
            model: this._gpuList, name: 'gpu-memory'});
        this._gpu.connect('notify::selected', () => {
            const v = this._gpuValues?.[this._gpu.selected];
            if (!this._syncing && v !== undefined && v !== (this._model.gpu.pending ?? this._model.gpu.current))
                this._run(['gpu-memory', v]);
        });
        gpu.add(this._gpu);
        this._restartRow = new Adw.ActionRow({title: 'Restart to use the new size', visible: false});
        const restart = new Gtk.Button({label: 'Restart…', valign: Gtk.Align.CENTER, css_classes: ['suggested-action']});
        restart.connect('clicked', () => this._spawn(['gnome-session-quit', '--reboot'], 'Could not restart'));
        this._restartRow.add_suffix(restart);
        gpu.add(this._restartRow);
        this.page.add(gpu);

        this._empty = new Adw.StatusPage({icon_name: 'speedometer-symbolic', title: 'No Ally Controls Here',
            description: 'This machine has no ROG Ally power controls, or their driver is not loaded.'});
        this.widget = new Gtk.Stack();
        this.widget.add_named(this.page, 'page');
        this.widget.add_named(this._empty, 'empty');
    }

    // A name for a new or renamed profile; done(name) once one is given.
    _askName(heading, current, action, done) {
        const entry = new Gtk.Entry({text: current, max_length: 32, activates_default: true, name: 'profile-name'});
        const dialog = new Adw.AlertDialog({heading, extra_child: entry, default_response: 'ok', close_response: 'cancel'});
        dialog.add_response('cancel', 'Cancel');
        dialog.add_response('ok', action);
        dialog.set_response_appearance('ok', Adw.ResponseAppearance.SUGGESTED);
        const taken = (this._model.profiles ?? []).filter(n => n !== current);
        const check = () => dialog.set_response_enabled('ok', M.goodProfileName(entry.text, taken) && entry.text !== current);
        entry.connect('changed', check);
        check();
        dialog.connect('response', (_d, r) => r === 'ok' && done(entry.text));
        dialog.present(this._win.win);
        entry.grab_focus();
    }

    _confirmDelete(name) {
        if (!name)
            return;
        const dialog = new Adw.AlertDialog({heading: `Delete ${name}?`,
            body: 'Manual keeps these settings until you change them.', close_response: 'cancel'});
        dialog.add_response('cancel', 'Cancel');
        dialog.add_response('delete', 'Delete');
        dialog.set_response_appearance('delete', Adw.ResponseAppearance.DESTRUCTIVE);
        dialog.connect('response', (_d, r) => r === 'delete' && this._run(['profile', 'delete', name]));
        dialog.present(this._win.win);
    }

    // A slider sends its value once it rests, not at every step.
    _later(key, fn) {
        if (this._timers[key])
            GLib.source_remove(this._timers[key]);
        this._timers[key] = GLib.timeout_add(GLib.PRIORITY_DEFAULT, SEND_AFTER, () => {
            delete this._timers[key];
            fn();
            return GLib.SOURCE_REMOVE;
        });
    }

    show(m) {
        this._model = m;
        this._syncing = true;
        try {
            this.widget.visible_child_name = m.available ? 'page' : 'empty';
            if (!m.available)
                return;
            this._manual.active = m.manual;
            if (JSON.stringify(m.profiles) !== JSON.stringify(this._profileNames)) {
                this._profileNames = m.profiles;
                this._profileList.splice(0, this._profileList.get_n_items(), m.profiles);
            }
            this._profile.visible = m.profiles.length > 0;
            this._noProfiles.visible = m.profiles.length === 0;
            this._profile.selected = m.profile ? m.profiles.indexOf(m.profile) : Gtk.INVALID_LIST_POSITION;
            this._profile.subtitle = m.profile ? (m.manual ? 'On' : 'Chosen when Manual is on') : 'None chosen';
            this._rename.sensitive = this._delete.sensitive = m.profile !== null;
            for (const source of ['battery', 'plugged']) {
                const {scale, row} = this._limit[source];
                if (this._timers[source])
                    continue;   // the user is moving it
                const adj = scale.adjustment;
                adj.lower = m.limit.min;
                adj.upper = m.limit.max;
                scale.set_value(m.limit[source]);
                row.subtitle = m.source === source ? 'Now' : '';
            }
            this._fans.visible = m.curveAvailable;
            this._curve.set(m.curve);
            this._boost.sensitive = m.boost !== null;
            this._boost.active = m.boost === true;
            const shown = m.gpu.pending ?? m.gpu.current;
            const values = shown !== null && !m.gpu.choices.includes(shown) ? [...m.gpu.choices, shown] : m.gpu.choices;
            if (JSON.stringify(values) !== JSON.stringify(this._gpuValues)) {
                this._gpuValues = values;
                this._gpuList.splice(0, this._gpuList.get_n_items(), values.map(M.gpuLabel));
            }
            this._gpu.sensitive = values.length > 0;
            if (shown !== null)
                this._gpu.selected = values.indexOf(shown);
            this._restartRow.visible = m.gpu.pending !== null && m.gpu.pending !== m.gpu.current;
            this._restartRow.subtitle = m.gpu.pending === null ? ''
                : `${M.gpuLabel(m.gpu.current)} now, ${M.gpuLabel(m.gpu.pending)} after a restart`;
        } finally {
            this._syncing = false;
        }
    }

    async _run(args) {
        await this._spawn(M.helperCommand(args, GLib.getenv('BESLINTU_HANDHELD_CMD')), 'Could not change the setting');
        this._win.refresh();
    }

    async _spawn(argv, failure) {
        try {
            const proc = Gio.Subprocess.new(argv, Gio.SubprocessFlags.NONE);
            await proc.wait_async(null);
            // 126: the password prompt was dismissed; nothing to report.
            if (!proc.get_successful() && proc.get_exit_status() !== 126)
                this._win.toast(failure);
        } catch (e) {
            this._win.toast(`${failure}: ${e.message}`);
        }
    }
}

class ControllerPage {
    constructor() {
        this.widget = new Adw.PreferencesPage();
        const group = new Adw.PreferencesGroup({title: 'Controller',
            description: 'The built-in controller can work the desktop like a mouse and keyboard, ' +
                'and is a plain Xbox controller for games.'});
        const modes = new Gtk.StringList();
        for (const [, label] of M.CONTROLLER_MODES)
            modes.append(label);
        this._mode = new Adw.ComboRow({title: 'Mode', model: modes, name: 'controller-mode'});
        group.add(this._mode);
        this.widget.add(group);

        const src = Gio.SettingsSchemaSource.get_default();
        this._settings = src?.lookup('org.beslintu.handheld', true)
            ? new Gio.Settings({schema_id: 'org.beslintu.handheld'}) : null;
        if (this._settings) {
            const sync = () => {
                const i = M.controllerIndex(this._settings.get_string('controller-mode'));
                this._mode.selected = i;
                this._mode.subtitle = M.CONTROLLER_MODES[i][2];
            };
            this._settings.connect('changed::controller-mode', sync);
            sync();
            this._mode.connect('notify::selected', () => {
                const nick = M.CONTROLLER_MODES[this._mode.selected][0];
                if (this._settings.get_string('controller-mode') !== nick) {
                    this._settings.set_string('controller-mode', nick);
                    report(`controller-mode: ${nick}`);
                }
            });
        } else {
            this._mode.sensitive = false;
        }

        const map = new Adw.PreferencesGroup({title: 'In desktop mode'});
        for (const [control, does] of M.DESKTOP_MAP) {
            const row = new Adw.ActionRow({title: control, subtitle: does, css_classes: ['property']});
            map.add(row);
        }
        this.widget.add(map);
    }
}

class Window {
    constructor(app) {
        this._statusPath = GLib.getenv('BESLINTU_HANDHELD_STATUS') || M.STATUS_PATH;
        this._shown = null;
        this.win = new Adw.ApplicationWindow({application: app, title: 'Ally Control Center',
            default_width: 960, default_height: 700, width_request: 360, height_request: 300});

        this._perf = new PerformancePage(this);
        this._controller = new ControllerPage();
        const pages = new Gtk.Stack();
        pages.add_named(this._perf.widget, 'performance');
        pages.add_named(this._controller.widget, 'controller');
        const sideList = new Gtk.ListBox({css_classes: ['navigation-sidebar']});
        const PAGES = [['performance', 'Performance', 'speedometer-symbolic'],
            ['controller', 'Controller', 'input-gaming-symbolic']];
        for (const [name, title, icon] of PAGES) {
            const item = new Adw.ActionRow({title, name: `page-${name}`});
            item.add_prefix(new Gtk.Image({icon_name: icon}));
            sideList.append(item);
        }
        sideList.select_row(sideList.get_row_at_index(0));

        const sideView = new Adw.ToolbarView({content: new Gtk.ScrolledWindow({child: sideList,
            hscrollbar_policy: Gtk.PolicyType.NEVER})});
        sideView.add_top_bar(new Adw.HeaderBar());
        this._toasts = new Adw.ToastOverlay({child: pages});
        const contentView = new Adw.ToolbarView({content: this._toasts});
        contentView.add_top_bar(new Adw.HeaderBar());

        const content = new Adw.NavigationPage({title: 'Performance', child: contentView});
        const split = new Adw.NavigationSplitView({
            sidebar: new Adw.NavigationPage({title: 'Ally Control Center', child: sideView}),
            content, min_sidebar_width: 200, max_sidebar_width: 260,
        });
        sideList.connect('row-selected', (_l, row) => {
            if (!row)
                return;
            const [name, title] = PAGES[row.get_index()];
            pages.visible_child_name = name;
            content.title = title;
        });
        sideList.connect('row-activated', () => split.set_show_content(true));
        const narrow = new Adw.Breakpoint({condition: Adw.BreakpointCondition.parse('max-width: 600sp')});
        narrow.add_setter(split, 'collapsed', true);
        this.win.add_breakpoint(narrow);
        this.win.content = split;

        try {
            this._monitor = Gio.File.new_for_path(this._statusPath).monitor_file(Gio.FileMonitorFlags.WATCH_MOVES, null);
            this._monitor.connect('changed', () => this.refresh());
        } catch (e) {
            this._monitor = null;
        }
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, POLL, () => {
            this.refresh();
            return GLib.SOURCE_CONTINUE;
        });
        this.win.connect('close-request', () => {
            GLib.source_remove(this._timer);
            this._monitor?.cancel();
            return false;
        });
        this._first = true;
        this.refresh();
    }

    async refresh() {
        let text = null;
        try {
            const [bytes] = await Gio.File.new_for_path(this._statusPath).load_contents_async(null);
            text = new TextDecoder().decode(bytes);
        } catch (e) {
            // no status file: nothing to control
        }
        const m = M.parseStatus(text);
        this._perf.show(m);
        const line = M.summary(m);
        if (line !== this._shown)
            report(`shown: ${line}`);
        this._shown = line;
        if (this._first) {
            this._first = false;
            const name = GLib.getenv('BESLINTU_ACC_FOCUS');
            if (name)
                this._find(this.win, name)?.grab_focus();
        }
    }

    _find(w, name) {
        if (w.get_name() === name)
            return w;
        for (let c = w.get_first_child(); c; c = c.get_next_sibling()) {
            const r = this._find(c, name);
            if (r)
                return r;
        }
        return null;
    }

    toast(title) {
        this._toasts.add_toast(new Adw.Toast({title, timeout: 4}));
    }
}

// --toggle asks the shell first (the handheld extension): Wayland lets only
// the shell bring a window forward over another one. Without the extension,
// the app does it itself, as far as Wayland allows.
if (ARGV.includes('--toggle')) {
    try {
        Gio.DBus.session.call_sync('org.gnome.Shell', '/org/beslintu/Handheld', 'org.beslintu.Handheld',
            'ToggleApp', null, null, Gio.DBusCallFlags.NO_AUTO_START, 3000, null);
        report('toggle: by the shell');
        system.exit(0);
    } catch (e) {
        // no extension: below
    }
}

const app = new Adw.Application({application_id: APP_ID, flags: Gio.ApplicationFlags.HANDLES_COMMAND_LINE});
app.add_main_option('toggle', 0, GLib.OptionFlags.NONE, GLib.OptionArg.NONE,
    'Open the window, or close it when it is in front', null);
app.connect('command-line', (_app, cl) => {
    const toggle = cl.get_options_dict().contains('toggle');
    const win = app.get_active_window();
    if (toggle && M.toggleAction(!!win, !!win?.is_active) === 'close') {
        report('toggle: close');
        win.close();
        return 0;
    }
    report(toggle ? 'toggle: open' : 'open');
    (win ?? new Window(app).win).present();
    return 0;
});
app.run([system.programInvocationName, ...ARGV]);
