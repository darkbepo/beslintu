// Desktop items (spec 022): which things on the desktop are "desktop items"
// and how they look when hidden. Plain JS, no Shell imports, so it is tested
// with gjs (tests/desktop-items.js); extension.js does the Shell part.

// Ubuntu's desktop icons (DING): its windows, one per screen, are
// desktop-type where Mutter allows it and always carry DING's own marker
// (`customJS_ding._keepAtBottom`). `win` is {type: 'desktop'|..., dingMarker}.
export function isIconWindow(win) {
    return !!win && (win.type === 'desktop' || !!win.dingMarker);
}

// Beslintu's desktop cards (the status card, the SSH card and any later
// one) have a top style class `beslintu-<name>-card`.
const CARD = /^beslintu-[a-z0-9-]+-card$/;
export function isCard(styleClasses) {
    return (styleClasses ?? []).some(c => CARD.test(c));
}

// The Quick Settings tile: lit while the items are shown.
export function tile(hidden) {
    return {checked: !hidden, subtitle: hidden ? 'Hidden' : 'Shown'};
}

// "Show Desktop Items" in GNOME's background menu: only while hidden (then
// that menu is what a right-click on the desktop opens).
export function menuEntryVisible(hidden) {
    return hidden;
}

// A hidden item is see-through and clipped to nothing, so it takes no
// clicks either; its own show/hide logic (`visible`) is left alone.
export function look(hidden) {
    return hidden ? {opacity: 0, clipped: true} : {opacity: 255, clipped: false};
}
