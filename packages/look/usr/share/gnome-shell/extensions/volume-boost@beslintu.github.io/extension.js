// Beslintu Volume Boost: a "Volume boost" button in the system menu (Quick
// Settings). It flips GNOME's own setting (Settings > Sound >
// Overamplification), so both always agree, and GNOME's volume slider
// stretches to 150 % by itself. Switching it off also brings a volume above
// 100 % back to 100 %: GNOME would leave the sound that loud.
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {QuickToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {getMixerControl} from 'resource:///org/gnome/shell/ui/status/volume.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const KEY = 'allow-volume-above-100-percent';

const BoostToggle = GObject.registerClass(
class BoostToggle extends QuickToggle {
    _init(settings) {
        super._init({
            title: 'Volume boost',
            subtitle: 'Up to 150%',
            iconName: 'audio-volume-overamplified-symbolic',
            toggleMode: true,
        });
        this.add_style_class_name('beslintu-volume-boost');
        settings.bind(KEY, this, 'checked', Gio.SettingsBindFlags.DEFAULT);
        this.connect('clicked', () => {
            if (!this.checked)
                this._backTo100();
        });
    }

    _backTo100() {
        const control = getMixerControl();
        const sink = control.get_default_sink();
        const full = control.get_vol_max_norm();
        if (sink && sink.volume > full) {
            sink.volume = full;
            sink.push_volume();
        }
    }
});

export default class VolumeBoostExtension extends Extension {
    enable() {
        this._settings = new Gio.Settings({schema_id: 'org.gnome.desktop.sound'});
        this._indicator = new SystemIndicator();
        this._indicator.quickSettingsItems.push(new BoostToggle(this._settings));
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
    }

    disable() {
        this._indicator.quickSettingsItems.forEach(i => i.destroy());
        this._indicator.destroy();
        this._indicator = this._settings = null;
    }
}
