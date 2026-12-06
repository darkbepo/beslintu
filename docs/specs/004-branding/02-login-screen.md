# 02: Login screen

Status: done
Blocked by: None
Milestone: M3
Goals: G3, G2

Spec: `docs/specs/004-branding.md`

## What to build
The login screen shows the eclipse lock-screen image behind the user list,
the Beslintu logo below it, dark style and red accent. First prove which
mechanism GNOME Shell 50 on Ubuntu 26.04 supports for the greeter
background, then build it so Yaru updates never leave it stale.

## Acceptance criteria
- [x] Mechanism proven in a VM or headless greeter (noted in Comments)
- [x] GDM dconf drop-in: logo, accent, dark style
- [x] Greeter background is the eclipse image; survives a Yaru update
- [x] Removing beslintu-look restores Ubuntu's login screen
- [x] Container test checks the drop-in and background setup

## Comments
- 2026-12-06 (Claude Code): Proven in a headless greeter: GNOME Shell 50.1 in
  a session mode with `parentMode: gdm` (greeter=true), stock Yaru
  `gdm-theme.gresource`. With `com.ubuntu.login-screen background-picture-uri`
  set to the eclipse lock image (size cover, colour black) the greeter shows
  the eclipse behind where the user list goes, and `org.gnome.login-screen
  logo` shows the Beslintu wordmark at the bottom. Control run without the
  key: plain #222222. So no rebuilt theme is needed (decision 0017): the drop-in
  touches no Yaru file, so a Yaru update cannot make it stale. A rebuilt
  `gdm-theme.gresource` also worked but needs `glib-compile-resources`
  (libgio-2.0-dev-bin); dropped. GDM compiles `/usr/share/gdm/dconf` at every
  start (`generate-config` in gdm.service); postinst/postrm run it too.
  Not seen yet: the real user list on top of it (no GDM behind the test
  shell); ticket 04's VM check covers that.
- 2026-12-06 (Claude Code): Release test of 2026.12.06.12 passed (drop-in
  compiles and reads back; purge removes it). The real greeter with its user
  list is checked in ticket 04.
