// Beslintu TV colour: full-range colour for TVs that can show it (spec 007).
// A per-user service started at login. It watches the displays through
// Mutter's DisplayConfig and, for an external display on automatic colour
// range at a TV resolution, either switches to full range (the TV says the
// range is selectable, or the user confirmed it earlier) or offers a one-time
// check with a test card. All decisions are in edid.js.
//
// Full range is applied as a temporary (session) change, so the user's saved
// display settings are never written. Gtk is loaded only for the test card.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import system from 'system';
import * as E from './edid.js';

const APP_ID = 'org.beslintu.TvColour';
const STATE_DIR = `${GLib.get_user_state_dir()}/beslintu`;
const STATE_FILE = `${STATE_DIR}/tv-colour.json`;
const DRM = '/sys/class/drm';
const DC = ['org.gnome.Mutter.DisplayConfig', '/org/gnome/Mutter/DisplayConfig',
    'org.gnome.Mutter.DisplayConfig'];
// Test card squares, 0-255: below 16 a limited-range TV shows them as black.
const DARK = [8, 11, 14];
const REFERENCE = 60;

function loadState() {
    try {
        const [, bytes] = GLib.file_get_contents(STATE_FILE);
        return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) {
        return {};
    }
}

function saveState(state) {
    GLib.mkdir_with_parents(STATE_DIR, 0o755);
    GLib.file_set_contents(STATE_FILE, `${JSON.stringify(state, null, 1)}\n`);
}

// Mutter connector name -> parsed EDID, from /sys/class/drm.
function readEdids() {
    const out = {};
    let en;
    try {
        en = Gio.File.new_for_path(DRM).enumerate_children('standard::name', Gio.FileQueryInfoFlags.NONE, null);
    } catch (e) {
        return out;
    }
    let info;
    while ((info = en.next_file(null))) {
        const name = info.get_name();
        if (!/^card\d+-/.test(name))
            continue;
        try {
            const [, bytes] = GLib.file_get_contents(`${DRM}/${name}/edid`);
            const edid = E.parseEdid(bytes);
            if (edid)
                out[E.mutterConnector(name)] = edid;
        } catch (e) {
            // No EDID (nothing connected).
        }
    }
    en.close(null);
    return out;
}

class TvColour {
    constructor() {
        this.app = new Gio.Application({application_id: APP_ID, flags: Gio.ApplicationFlags.DEFAULT_FLAGS});
        this.app.connect('startup', () => this._startup());
        this.app.connect('activate', () => {});
        this._asked = new Set();     // TVs offered the check this session
        this._showing = false;
    }

    run(argv) {
        return this.app.run(argv);
    }

    _startup() {
        this.app.hold();
        const action = (name, fn) => {
            const a = new Gio.SimpleAction({name, parameter_type: new GLib.VariantType('s')});
            a.connect('activate', (_a, p) => fn(p.unpack()));
            this.app.add_action(a);
        };
        action('check', id => this._check(id));
        action('never', id => this._remember(id, 'auto'));

        this.bus = Gio.bus_get_sync(Gio.BusType.SESSION, null);
        this.bus.signal_subscribe(DC[0], DC[2], 'MonitorsChanged', DC[1], null,
            Gio.DBusSignalFlags.NONE, () => this._soon());
        this._soon();
    }

    _call(method, args, sig) {
        return new Promise((resolve, reject) => this.bus.call(DC[0], DC[1], DC[2], method, args,
            sig ? new GLib.VariantType(sig) : null, Gio.DBusCallFlags.NONE, -1, null, (b, r) => {
                try {
                    resolve(b.call_finish(r).recursiveUnpack());
                } catch (e) {
                    reject(e);
                }
            }));
    }

    _soon() {
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1500, () => {
            this._timer = 0;
            this._evaluate().catch(e => console.warn(`tv-colour: ${e.message}`));
            return GLib.SOURCE_REMOVE;
        });
    }

    // The current displays, each with what edid.js needs.
    async _displays() {
        const [serial, monitors, logical, props] = await this._call('GetCurrentState', null,
            '(ua((ssss)a(siiddada{sv})a{sv})a(iiduba(ssss)a{sv})a{sv})');
        const edids = readEdids();
        const displays = monitors.map(([spec, modes, mprops]) => {
            const mode = modes.find(m => m[6]['is-current']);
            return {
                connector: spec[0], mode: mode?.[0], width: mode?.[1], height: mode?.[2],
                builtin: !!mprops['is-builtin'], rgbRange: mprops['rgb-range'] ?? E.RANGE.UNKNOWN,
                name: mprops['display-name'] ?? spec[0], edid: edids[spec[0]] ?? null,
            };
        }).filter(d => d.mode);
        return {serial, logical, props, displays};
    }

    async _evaluate() {
        if (this._showing)
            return;
        const cur = await this._displays();
        const state = loadState();
        const full = [];
        for (const d of cur.displays) {
            const what = E.decide({...d, remembered: state[d.edid?.id]});
            if (GLib.getenv('TV_COLOUR_DEBUG'))
                print(`${d.connector} ${d.width}x${d.height} range=${d.rgbRange} edid=${JSON.stringify(d.edid)} -> ${what}`);
            if (what === 'full')
                full.push(d.connector);
            else if (what === 'ask' && !this._asked.has(d.edid.id))
                this._offer(d);
        }
        if (full.length)
            await this._apply(cur, full, E.RANGE.FULL);
    }

    // Only the range of `connectors` changes; layout, modes and scale stay.
    async _apply(cur, connectors, range) {
        const lms = cur.logical.map(([x, y, scale, transform, primary, specs]) => [x, y, scale, transform, primary,
            specs.map(s => {
                const d = cur.displays.find(dd => dd.connector === s[0]);
                const p = connectors.includes(s[0]) ? {'rgb-range': GLib.Variant.new_uint32(range)} : {};
                return [s[0], d.mode, p];
            })]);
        const props = 'layout-mode' in cur.props ? {'layout-mode': GLib.Variant.new_uint32(cur.props['layout-mode'])} : {};
        await this._call('ApplyMonitorsConfig', new GLib.Variant('(uua(iiduba(ssa{sv}))a{sv})',
            [cur.serial, 1 /* temporary */, lms, props]));
    }

    _offer(d) {
        this._asked.add(d.edid.id);
        const n = new Gio.Notification();
        n.set_title(`Smoother colours on ${d.name}?`);
        n.set_body('Videos on this TV may show colour bands. A quick check tells whether it can show full-range colour.');
        n.set_icon(new Gio.ThemedIcon({name: 'video-display'}));
        n.set_default_action_and_target('app.check', new GLib.Variant('s', d.edid.id));
        n.add_button_with_target('Check', 'app.check', new GLib.Variant('s', d.edid.id));
        n.add_button_with_target('Not for this TV', 'app.never', new GLib.Variant('s', d.edid.id));
        this.app.send_notification(`tv-${d.edid.id}`, n);
    }

    _remember(id, answer) {
        const state = loadState();
        state[id] = answer;
        saveState(state);
        this.app.withdraw_notification(`tv-${id}`);
    }

    async _check(id) {
        if (this._showing)
            return;
        const cur = await this._displays();
        const d = cur.displays.find(dd => dd.edid?.id === id);
        if (!d)
            return;   // that TV isn't connected any more
        this.app.withdraw_notification(`tv-${id}`);
        this._showing = true;
        try {
            await this._apply(cur, [d.connector], E.RANGE.FULL);
            const answer = await this._testCard(d.connector);
            if (answer === 'yes') {
                this._remember(id, 'full');
            } else {
                if (answer === 'no')
                    this._remember(id, 'auto');
                await this._apply(await this._displays(), [d.connector], E.RANGE.AUTO);
            }
        } finally {
            this._showing = false;
        }
    }

    // Full-screen test card on `connector`. Resolves 'yes', 'no' or 'closed'.
    async _testCard(connector) {
        const {default: Gtk} = await import('gi://Gtk?version=4.0');
        const {default: Gdk} = await import('gi://Gdk?version=4.0');
        Gtk.init();
        const css = new Gtk.CssProvider();
        const grey = v => `rgb(${v},${v},${v})`;
        css.load_from_string(`
            window.beslintu-tv { background-color: #000000; }
            .beslintu-tv label { color: #b0b0b0; font-size: 20pt; }
            .beslintu-tv .hint { color: #707070; font-size: 13pt; }
            .beslintu-tv .square { min-width: 180px; min-height: 180px; }
            ${DARK.map(v => `.beslintu-tv .sq${v} { background-color: ${grey(v)}; }`).join('\n')}
            .beslintu-tv .ref { background-color: ${grey(REFERENCE)}; }
            .beslintu-tv button { font-size: 16pt; padding: 12px 28px; color: #ffffff;
                background: #303030; border-radius: 10px; }
            .beslintu-tv button.yes { background: #a51d2d; }`);
        Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), css,
            Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);

        return new Promise(resolve => {
            let answered = false;
            const win = new Gtk.Window({title: 'TV colour check', decorated: false, css_classes: ['beslintu-tv']});
            const finish = answer => {
                if (answered)
                    return;
                answered = true;
                resolve(answer);
                win.destroy();
            };
            const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 48,
                halign: Gtk.Align.CENTER, valign: Gtk.Align.CENTER});
            box.append(new Gtk.Label({label: 'Can you see three very dark squares to the left of the grey one?'}));
            const row = new Gtk.Box({spacing: 40, halign: Gtk.Align.CENTER});
            for (const v of DARK)
                row.append(new Gtk.Box({css_classes: ['square', `sq${v}`]}));
            row.append(new Gtk.Box({css_classes: ['square', 'ref']}));
            box.append(row);
            box.append(new Gtk.Label({css_classes: ['hint'],
                label: 'Look closely; dim the room if you can. If they are missing, the TV is hiding dark detail.'}));
            const buttons = new Gtk.Box({spacing: 24, halign: Gtk.Align.CENTER});
            const yes = new Gtk.Button({label: 'Yes, I see all three', css_classes: ['yes']});
            const no = new Gtk.Button({label: 'No, some are missing'});
            yes.connect('clicked', () => finish('yes'));
            no.connect('clicked', () => finish('no'));
            buttons.append(yes);
            buttons.append(no);
            box.append(buttons);
            win.set_child(box);

            const keys = new Gtk.EventControllerKey();
            keys.connect('key-pressed', (_c, keyval) => {
                if (keyval === Gdk.KEY_Escape)
                    finish('closed');
                return false;
            });
            win.add_controller(keys);
            win.connect('close-request', () => {
                finish('closed');
                return false;
            });

            const monitors = Gdk.Display.get_default().get_monitors();
            let target = null;
            for (let i = 0; i < monitors.get_n_items(); i++) {
                const m = monitors.get_item(i);
                if (m.get_connector() === connector)
                    target = m;
            }
            if (target)
                win.fullscreen_on_monitor(target);
            else
                win.fullscreen();
            win.present();
        });
    }
}

new TvColour().run([system.programInvocationName, ...system.programArgs]);
