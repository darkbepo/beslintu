// Beslintu Full App Names: names in Show Apps, its folders and search results
// wrap onto more lines instead of ending in "…". GNOME does this only for the
// app under the mouse (AppViewItem._updateMultiline); here it is always so.
import Pango from 'gi://Pango';
import * as AppDisplay from 'resource:///org/gnome/shell/ui/appDisplay.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';

function setWrapped(item, wrapped) {
    if (!item.icon?.label)
        return;
    item[wrapped ? 'add_style_class_name' : 'remove_style_class_name']('beslintu-full-name');
    item.icon.x_expand = wrapped;   // use the width stylesheet.css frees up
    item.icon.label.clutter_text.set({
        line_wrap: wrapped,
        line_wrap_mode: wrapped ? Pango.WrapMode.WORD_CHAR : Pango.WrapMode.NONE,
        ellipsize: wrapped ? Pango.EllipsizeMode.NONE : Pango.EllipsizeMode.END,
    });
}

function forExistingItems(callback) {
    for (const item of Main.overview._overview.controls.appDisplay.getAllItems()) {
        callback(item);
        item.view?.getAllItems().forEach(callback);   // a folder's own apps
    }
}

export default class FullNamesExtension extends Extension {
    enable() {
        this._injections = new InjectionManager();
        // New icons start wrapped; icons without a name (the panel) have no label.
        for (const cls of [AppDisplay.AppIcon, AppDisplay.FolderIcon]) {
            this._injections.overrideMethod(cls.prototype, '_init', original => function (...args) {
                original.apply(this, args);
                setWrapped(this, true);
            });
        }
        // Hover and focus no longer fold the name again.
        this._injections.overrideMethod(AppDisplay.AppViewItem.prototype, '_updateMultiline', () => function () {});
        forExistingItems(item => setWrapped(item, true));
    }

    disable() {
        this._injections.clear();
        this._injections = null;
        forExistingItems(item => setWrapped(item, false));
    }
}
