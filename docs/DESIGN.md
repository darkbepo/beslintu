# Design

Beslintu is a rebranded layer on Ubuntu 26.04 LTS, not a fork. Ubuntu's own
archives keep delivering Ubuntu packages and security updates; Beslintu changes
ship as Debian packages from Beslintu's own signed apt repo, so every machine
receives them as ordinary system updates.

## Packages
- `beslintu-base` (every machine): branding, system tweaks (apt timeouts, zram,
  journal cap), the Beslintu apt source and signing key, unattended updates.
  Hardware support (firmware, microcode, Mesa/Intel video drivers, thermald,
  power profiles, GPU switching) comes in as Recommends.
- Everyday pieces (spec 011). `beslintu-base`: the Epson and Gutenprint
  printer drivers and Document Scanner as Recommends (Ubuntu already brings
  CUPS, driverless printing, ipp-usb, sane-airscan, HPLIP, brlaser, splix,
  foo2zjs); `battery-care`, a boot-time oneshot that turns on UPower's charge
  limit once per battery (NativePath, model and serial), so GNOME's Settings
  switch stays the user's; `disk-care`, a daily timer that frees caches,
  crash reports, old snaps and the journal under 10% or 5 GB free and warns
  the users under 5% and 10 GB, and warns about NVMe critical warnings from
  udisks (GNOME's own disk warning reads only SATA SMART); GNOME's 30-day
  trash and temp cleanup on and apt's weekly autoclean. `beslintu-apps`:
  LibreOffice, the free fonts with Microsoft's metrics (Carlito, Caladea,
  Liberation 2), GSConnect, the iPhone tools and qBittorrent (torrents and
  magnet links) as Recommends, and
  `/usr/lib/libreoffice/share/registry/beslintu.xcd` (LibreOffice only reads
  registry layers there) with Office save formats and the format question
  off. `look-setup` turns GSConnect on once per user. Controllers need
  nothing new: the kernel drives them and steam-launcher's udev rules give
  the user access to their raw devices and uinput.
- Packages added as Recommends later reach existing machines once through
  `vendor-apps`, which installs each name in `/usr/lib/beslintu/install-once.d/*`
  that was never installed (unattended-upgrades doesn't add new Recommends);
  removed later, a package stays removed. It also adds LibreOffice's
  translation for the machine's language.
- Settings ship as drop-ins under `/usr/lib` wherever the system reads them
  from there (zram, sysctl, journald), so upgrades never prompt and a machine
  overrides them in `/etc`. Only apt config has to live in `/etc`.
- Automatic updates: an unattended-upgrades drop-in in `beslintu-base` adds
  Beslintu (whatever channel the source points at), Ubuntu's `-updates`, Brave
  and AnyDesk to Ubuntu's default origins, installed daily by Ubuntu's own
  timers, never with an automatic reboot. They run plugged in or on battery
  with 50 % or more left (`update-power`), and a skipped install is tried again
  every hour until 23:00 (decision 0068). Updates that need a removal are held
  back and finished by hand ("Partial Upgrade").
- Branding in `beslintu-base`: Ubuntu's files that show its name are moved
  aside with `dpkg-divert --rename` to `*.ubuntu`, where Ubuntu's updates keep
  landing; `brand` (run at install and by a trigger on those copies) writes
  Beslintu's versions in their place, never as files dpkg owns, so removing
  the package gives Ubuntu's back. That covers os-release, issue, lsb-release,
  the SSH message's help links (one Beslintu line: version and channel) and
  the release-upgrade offer (`Prompt=never`, spec 008). Ubuntu Pro's SSH
  advert is only moved aside (run-parts skips names with a dot). The first-
  login welcome skips Ubuntu's Pro and Insights pages through the unowned
  `/etc/gnome-initial-setup/vendor.conf`, and its mascot is shadowed by
  Beslintu's logo under the same icon names in hicolor (GTK looks there
  before the program's built-in icons). Software Updater stays installed, but
  a schema override stops it opening by itself for normal updates, and
  `beslintu-look` diverts its menu entry aside; update-notifier keeps running
  for its "restart required" notice.
- Updates on demand (spec 014): `update-now` in `beslintu-base` (python3,
  root) does in one run what the automatic updates spread over a day: apt
  update and full upgrade (old config files kept), the install helper
  (`vendor-apps`, if `beslintu-apps` is there) and `snap refresh`. A failed
  step never stops the later ones; it waits up to 10 minutes while apt's lock
  is held; an upgrade that would remove packages stops before installing
  until asked again with `--allow-removals` or `--keep-installed`. It prints
  one event per line (`step`, `status`, `progress`, `log`, `removals`,
  `result`, `restart`, `end`) and keeps going if the reader goes away. The
  **Beslintu Updater** (`beslintu-look`, GTK 4 and libadwaita, logic in
  `updater/model.py`) runs it through pkexec (polkit `org.beslintu.update`,
  admin password remembered for a few minutes, never passwordless) and only
  draws those events; it can't be closed mid-update. Over SSH:
  `sudo /usr/lib/beslintu/update-now`.
  At login, `usb-check` (autostart) tells the user once per login when the
  system runs from a USB disk without `beslintu-portable`, with the command
  that installs it. `vendor-apps` purges kdump-tools once: its crash-dump
  reservation (320 MB to 4 GB of RAM) is useless on a family PC.
- App names (spec 015): `app-names` in `beslintu-look` writes renamed or
  hidden copies of menu entries into `/usr/share/ubuntu/applications`, which
  Ubuntu's session reads before the packages' and snaps' own folders, with a
  `mimeinfo.cache` so file types keep their apps. The originals stay
  untouched. It runs at install, by a dpkg trigger on
  `/usr/share/applications` and by a path unit on the snaps' entries; the
  lists are at the top of the script. Old names stay as search words, Danish
  names come with it. `look-setup` makes the System Tools folder once per user.
- `beslintu-apps` (recommended, removable): Brave's and AnyDesk's repos, a
  helper that installs Brave, AnyDesk, Discord and Parsec once and keeps
  Discord and Parsec current, Firefox removed and pinned away, Brave as
  default browser and dock entry (schema override plus a once-per-user login
  script for existing users). The login script also turns on Brave's Vulkan
  flag once per user (`brave-webgpu`, as if chosen in brave://flags), so pages
  such as Jellyfin's player get WebGPU without the "unsafe WebGPU" flag and its
  warning bar; not with NVIDIA's own driver yet (decision 0075).
  The helper also installs Universal Edit (spec 016) from its newest GitHub
  release, checked against the SHA-256 on the release page, on every PC
  (both channels). `/etc/xdg/ubuntu-mimeapps.list` makes it the default
  for pictures, video, music, PDF, text and 3D; a user's own choice wins, and
  where it isn't installed the usual apps open them. Office files, web pages
  and archives are left out. A system-wide setting skips its first-start
  question, whose "Yes" would take those too.
  A second login script (`keyring-setup`) stops apps asking for the keyring
  password on machines that log in automatically: if the login keyring is
  still locked after login, it asks for the password once and then takes the
  keyring's own password away (no login keyring yet: makes one without a
  password). Where a password login unlocked the keyring it does nothing.
- `beslintu-games` (recommended by beslintu-desktop, removable): games
  without setup (spec 010). The `vendor-apps` helper installs it once (so
  machines from before it get it too) and then runs the steps it drops into
  `vendor-apps.d`: turn on i386; install Steam from Valve's repo the first
  time through Beslintu's copy of the repo and key (Steam's own package then
  adds the repo and apt keeps it current; unattended-upgrades allows Valve's
  origin); install Heroic and umu-launcher from their GitHub release `.deb`s
  and keep them current; keep one GE-Proton per machine in
  `/var/lib/beslintu/proton/current`, pinned to the tag in
  `games/proton-fix/manifest` (decision 0076; the newest release only without
  a manifest) and checked against its release checksum (
  not under `/usr`, which Steam's container, steamrt4, won't take in; a copy
  in the old `/usr/lib/beslintu/proton` is moved there once, by the package's
  update and by the helper). Into that Proton the helper puts Beslintu's fixed
  `winewayland.so` (both, x86_64 and i386; the originals kept as `.orig`, and
  only when they match the manifest's checksums) and a `user_settings.py`
  that turns on Proton's Wayland driver (`PROTON_ENABLE_WAYLAND=1`) with a
  fontconfig file asking for GNOME's subpixel text; a program's own
  `PROTON_ENABLE_WAYLAND=0` still sends it to X11 (decision 0076). The fix
  is `packages/games/proton-fix/winewayland.patch`, rebuilt for a new GE tag
  with `scripts/build-proton-fix <tag>` (podman, ubuntu:26.04), which also
  writes the manifest and so moves the pin; the dev disk's Proton watch says
  when that is worth doing (decision 0078). That Proton is linked into
  `/usr/share/steam/compatibilitytools.d/Beslintu-Proton`, where Heroic and
  Steam find it, and a login step (`games/user-setup`) makes it Heroic's
  runner when Heroic has none that works (decision 0069), with ~/Games/Windows
  as its Windows folder; `windows-prefs` keeps every Windows folder (that one,
  Heroic's old one, Steam's per game) at the screen's DPI (GNOME's scale x 96
  when Proton draws through Wayland, else Xft.dpi), with Ubuntu Sans 9 pt
  window fonts and ClearType, and in a flat Yaru palette, at login and every
  10 minutes (decisions 0074, 0076);
  a user path unit (`beslintu-games-shortcuts`) adds `StartupWMClass=steam_app_<id>`
  to Steam's game shortcuts as Steam writes them, so the dock shows a running
  game with its icon (decision 0070); it also writes an app-menu entry per Epic game Heroic
  installed (decision 0073);
  add `libnvidia-gl-<N>:i386` where the NVIDIA driver's amd64 half is
  installed. Newest releases come from GitHub's releases-page redirect, not
  its API. `run-windows`, the default app for `.exe` and `.msi`, runs a file
  with umu-launcher, that Proton (Windows' DPI, fonts and the desktop's
  colours set first, by `windows-prefs`, decisions 0074, 0076) and GameMode (asked for by
  the game's process id, decision 0073) in `~/Games/Windows`, turns the
  prefix's Start-menu shortcuts into app-menu entries
  (`~/.local/share/applications/beslintu-windows/`, with the .exe's own icon
  and its window class, decision 0070), gives every Windows program in the
  prefix and Heroic's game folders, Wine's own programs and each program it
  starts a hidden entry with its icon and window class
  (`beslintu-windows-hidden/`), since GNOME takes no window icons over
  Wayland (decision 0077), puts installers' desktop shortcuts on
  the desktop (decision 0071; also at login) and shows one plain
  notification when a program fails at once. `run-windows --window` (Files'
  "Run in a window") runs a program inside Wine's virtual desktop, 80 % of
  the screen, drawn through Wayland like the rest, for installers and old
  games that cover the screen (decision 0082); the desktop's icons don't load
  Files' extensions, so `user-setup` also links it into the Scripts menu
  (`~/.local/share/nautilus/scripts/Run in a window`). Proton starts one
  program at a time per Windows folder, so a program started while another
  runs says it waits for that one. While a program loads, the
  `windows-starting` extension (in `beslintu-games`) shows a spinner and its
  name in the top bar: `run-windows` writes a file per program in
  `$XDG_RUNTIME_DIR/beslintu-windows/starting/`, and the spinner stops when a
  window of the program's class (the .exe's name, or the window's
  `explorer.exe`) appears, the program ends, or ten minutes pass (decision 0083). `open-disc`, the default app
  for `.iso` and `.cue`, mounts a disc image read-only through udisks and
  opens it in Files; a `.cue`'s raw data track is first copied as an `.iso`
  into `~/.cache/beslintu/discs`, removed once the disc is ejected. Wine's
  mount manager makes a mounted image a CD drive by itself (spec 028,
  decision 0082). An AppArmor profile for umu-run
  (like Ubuntu's for Steam) lets Proton's container use user namespaces.
  Steam needs xterm (Ptyxis doesn't satisfy it), so the package diverts
  xterm's two menu entries aside: one terminal in the menu, `xterm` still runs.
  Removing the package leaves the launchers, Proton and games; i386 stays on.
- `beslintu-hardware` (desktops only, removable): RGB lights and fan modes
  (spec 013). The `vendor-apps` helper installs it once on a machine without a
  system battery (a mouse's battery, scope Device, doesn't count); nothing
  recommends it, so laptops never get it. It brings OpenRGB (Ubuntu's, with its
  udev rules for use without root) and installs CoolerControl from
  CoolerControl's own repo, the same source and key its setup script writes
  (unattended-upgrades allows origin CoolerControl).
  - Lights: Beslintu leaves them as they are. `beslintu-ram-rgb.service` loads
    `i2c-dev` at boot only when the firmware's memory table (SMBIOS type 17)
    says DDR4; never `acpi_enforce_resources=lax`. If the user saves an
    OpenRGB profile named "Beslintu", `rgb-profile` (autostart) applies it at
    login and after every wake from sleep.
  - Fans: `fans` (root) keeps one CoolerControl profile, "Beslintu", from the
    CPU temperature, assigned to every case and CPU fan CoolerControl can set;
    GPU fans keep their own curve. Quiet (default), Balanced and Performance
    are that profile's curve, all at full speed by 85 °C. It talks to
    CoolerControl's API with a write token made at first start while the
    password is still the default (kept root-only in `/var/lib/beslintu/fans`);
    if the user changed the password first, nothing is reset and the menu
    stays hidden. `beslintu-fans.service` reapplies the chosen mode at boot;
    `/run/beslintu-fans/status.json` tells the menu what to show; polkit lets
    the active local user run `fans set <mode>` without a password.
  - Fans menu: a Quick Settings toggle (`fans@beslintu.github.io`) with the
    three modes.
  - Case fans (opt-in, never prompted): boards whose fan chip Ubuntu doesn't
    drive (Gigabyte IT87xx, MSI NCT6687) get "Control case fans too…". It
    installs `it87-dkms` or `nct6687d-dkms` from CoolerControl's repo, loads
    it at boot, and with Secure Boot on asks the firmware to trust Ubuntu's
    DKMS key (blue MokManager screen once, password 1234), with the steps on
    screen. Skipped or failed, the case fans keep the BIOS curve.
- `beslintu-look` (in beslintu-desktop): Dash to Panel installed system-wide
  (without its own compiled schema, so the system defaults reach it), the
  eclipse wallpaper and lock screen, and a gschema override that makes the
  dark red Yaru theme, the bottom panel and the dock apps the defaults (plain
  and `:ubuntu` session). Defaults reach every setting a user never changed;
  a once-per-user login script fixes the dock list, which Ubuntu's first
  login has already changed. Private apps (BESTV, which carries an access
  token) never go into the public repo.
  The icon theme is `Beslintu` (`/usr/share/icons/Beslintu`), which inherits
  Yaru-red-dark and adds only Beslintu's Trash (a dark bin with a red rim,
  empty and full). The Trash shows on the desktop (Ubuntu hides it), so
  desktop icons can be dragged onto it, also by touch, where Ubuntu's desktop
  icons have no long-press menu. Picking another accent or the light style in
  Settings switches to plain Yaru again, with Yaru's bin.
  On a touchscreen PC (spec 023) one tap opens things: look-setup sets Files'
  click-policy to single once per user where udev reports a touchscreen, and
  Ubuntu's desktop icons (DING) follow it. A finger held still for 500 ms on
  a desktop icon or the empty desktop opens its menu: `/usr/lib/beslintu/ding-touch`
  adds `beslintuLongPress.js` and a small patch (`/usr/share/beslintu/ding-touch`)
  to DING, from beslintu-look's postinst and its dpkg trigger on DING's folder,
  only when the patch fits; Ubuntu's files stay as `*.beslintu-orig` and
  come back on removal. It watches the presses DING already gets (touch
  arrives as button 1), so tapping and dragging are unchanged.
  It also ships Beslintu's own GNOME Shell extension, the status card
  (`status-card@beslintu.github.io`, spec 003): free space per disk and CPU
  and GPU temperature on the desktop, top left, amber/red near the limits,
  and power use (spec 012): the whole PC's watts, estimated from the CPU and
  GPU sensors plus a fixed allowance, or measured by the battery while a
  laptop runs on it. A root service, `beslintu-power`, samples the
  root-only RAPL counter, amdgpu and `nvidia-smi` (never waking a sleeping
  NVIDIA GPU) every 3 s into `/run/beslintu-power/power`; the card only
  reads that file. The same `nvidia-smi` call gives the NVIDIA GPU's
  temperature (its driver has no hwmon sensor), which the card shows as the
  GPU temperature when no other GPU sensor exists. The meter runs in the C
  locale, so a comma-decimal system language can't break its numbers. Its
  decisions live in a pure `card.js` tested with gjs in the release test; the
  extension only reads `/proc` and `/sys` asynchronously and draws. It is on
  by default and added once per user by the login script, so turning it off
  sticks.
  The login screen gets the Beslintu look from a GDM settings drop-in
  (`/usr/share/gdm/dconf/95-beslintu-settings`, spec 004): the eclipse
  lock image as background through Ubuntu's own `com.ubuntu.login-screen`
  keys, the Beslintu logo below the user list, dark style, red accent. GDM
  compiles that folder at every start; the package also rebuilds it on
  install and removal, so the next login screen changes without a reboot.
  The same drop-in switches on the login eclipse (spec 006), a login-screen
  only extension (`session-modes: gdm`). It paints the lock image's sky
  without the sun over that background and keeps the eclipse exactly behind
  the password prompt's avatar, the avatar covering the black disc; there
  is none on the user list. Both pictures are cut from the lock image by
  `scripts/make-login-eclipse`. Without the extension the login screen shows
  the plain lock image. Checked by `tests/headless-shell/greeter`.
  A floating on-screen keyboard: the GJS OSK extension, vendored like Dash
  to Panel and on by default, closed until opened. "On-Screen Keyboard" in
  Show Apps and a keyboard button in the panel open and close it; it can be
  dragged anywhere by the grip bar along its top and types into every app on
  Wayland. On a touch screen it
  also opens when a text field is tapped (the last input device, as GNOME's
  own keyboard tracks it), also on the lock and login screens, and stays on
  through lock and unlock (spec 019). It opens when the app asks for it, or on
  a tap (not a scroll) in the text: inside a shell field, anywhere that leaves
  a text box focused in a browser, on the text cursor's line in other apps. So
  tapping a list while a filter box has the focus leaves it closed (decision
  0067). Closed with its X, it comes back when
  the still-focused field is tapped again. It takes over from GNOME's built-in
  keyboard while it is on. Its keys use the red accent. It is sized for
  fingers: the compact layout, full width, 45 % of the screen's height. On
  the lock and login screens the box with the focused field (the password)
  moves up above it while it is open. Quick Settings scrolls when it is
  taller than the screen (desktop-items' `quickScroll.js`): on the Ally's
  1280x720 with the panel at the bottom, the power menu ran off the top.
  Small built-in screens start at 150 % (`/usr/lib/beslintu/display-scale`,
  spec 019): at boot, before the login screen, and again when a graphics
  driver adds a connector (a udev rule; on the Ally the panel appears after
  the boot run, which does nothing until a connector exists), a PC whose only built-in panel
  is landscape, at least 1920x1080 and under 8" (EDID size) gets a
  system-wide default layout, `/etc/xdg/monitors.xml`, with that panel at
  1.5. Mutter uses it for the login screen and every user without a layout
  of their own; a scale picked in Settings is saved in the user's file and
  wins. The script only replaces or removes a file it wrote (first-line
  mark), removes it when no panel qualifies, and skips portrait-native panels.
  TV colour (`/usr/lib/beslintu/tv-colour`, a gjs service started at login,
  spec 007): Intel sends TVs limited-range colour by default and doesn't
  dither, so videos show bands. For an external display on automatic range
  at a TV resolution with a CTA EDID, the service switches to full range when
  the EDID says the range is selectable (QS flag); otherwise it offers a
  one-time check per TV (notification, then a full-screen test card with
  squares at 8, 11 and 14 of 255 that a limited-range TV turns black). The
  answer is kept per TV (EDID maker/model/serial) in
  `~/.local/state/beslintu/tv-colour.json`. Full range is applied through
  Mutter's DisplayConfig as a session change, never saved; ranges set by
  hand and built-in screens are left alone.
  The boot splash is a Plymouth `two-step` theme `beslintu` (the module
  Ubuntu's own splash uses, so the disk-password prompt and update screens
  are Plymouth's tested ones): black, the eclipse pulsing as the animation,
  the white wordmark below, a red-edged password field. Its images come from
  `scripts/make-logos`. It is the `default.plymouth` alternative at priority
  150 (Ubuntu's bgrt: 110), so a splash picked by hand stays. The initramfs is
  rebuilt through `update-initramfs -u` (dracut or initramfs-tools) only when
  the splash or the default changed; a failed rebuild never fails the update
  and is retried next time. Removing beslintu-look drops the alternative and
  rebuilds, so Ubuntu's splash returns.
- `beslintu-portable` (USB-disk installs only): generic initramfs, removable
  boot path, hibernation off, TRIM, USB autosuspend off, and a boot menu
  (safe graphics, Ventoy) that stays hidden: Esc within the first second opens
  it, and after a failed boot Ubuntu's recordfail shows it for 5 s. It does
  not search for other systems (os-prober), which would force the menu open
  for 10 s on a PC with Windows; the PC's own boot menu starts those.
  It also carries the dev disk's **Proton watch** (decision 0078): a top-bar
  item whose checker compares GE-Proton's releases feed with the pinned tag
  (git fetches of file lists only, no GitHub API), a minute after login and
  every 6 hours: amber at 3+ releases behind, red when Wine's Wayland driver,
  GE's Wayland patches or the Proton base changed; the menu lists the newer
  releases and copies the rebuild command.
  It also carries the dev disk's **SSH card**: a second desktop card under
  the status card listing the `Host` aliases in `~/.ssh/config` (and its
  Includes; patterns skipped). Click opens `xdg-terminal-exec ssh <alias>`;
  right-click copies `ssh <alias>`; a green dot when the host's SSH port
  answers (a TCP connect each minute, none for proxied hosts). The alias is
  the name to give Claude. Ubuntu's desktop icons (DING) are a full-screen
  window that takes every desktop click, so this card sits in the window
  group just above DING's window (found by its `customJS_ding` marker) and is
  put back there on every restack; normal windows still cover it. The look
  login script turns it on once where it is installed.
- New Document in Files (`beslintu-look`): GNOME shows that right-click menu
  only when the user's templates folder has files, and Ubuntu's is empty. The
  look login script puts an empty text file there, and once LibreOffice is
  installed an empty Word, Excel and PowerPoint file, each once per user, with
  Danish names on a Danish system and English ones otherwise. Deleted ones stay
  gone and a user's own files are never overwritten. The empty documents are
  made by `scripts/make-templates` (A4, no language or author inside).
- Windows habits (spec 017, `beslintu-look`): Super+E opens Files, Super+I
  Settings (taken from Dash to Panel's hide toggle), Super+Shift+S the
  screenshot tool (Print still works), and Ctrl+Shift+Esc the Task Manager
  (Resources). The first three are schema defaults; Ctrl+Shift+Esc is a custom
  shortcut the look login script adds once per user, skipped when the user
  already has those keys. Super+V is clipboard history (spec 018), so
  notifications keep only Super+M. The default wallpaper is the eclipse
  without a name on it (the lock screen's picture), also in the ISO's live
  session; users who chose a wallpaper keep it.
- Clipboard history (spec 018, `clipboard@beslintu.github.io`, `beslintu-look`):
  Super+V shows the last 25 copied texts and PNG pictures; Enter or a click
  puts one back and pastes it (Ctrl+Shift+V in terminals), Delete removes one,
  Clear all empties it. Kept in memory only, gone at log-out. Copies marked
  secret by password managers (`x-kde-passwordManagerHint`) and copies over
  10 MB are never kept. The extension grabs Super+V itself (no schema) and
  waits for it if GNOME still has it. On by default; the look login script
  turns it on once for existing users. `tests/headless-shell/run clipboard`
  tests it in a real Shell.
- Desktop items (spec 022, `desktop-items@beslintu.github.io`,
  `beslintu-look`): Super+Shift+D, or the Desktop Items tile in the system
  menu, hides Ubuntu's desktop icons (DING's windows) and Beslintu's desktop
  cards (any top actor with a `beslintu-<name>-card` style class), so only
  the wallpaper shows; again brings them back. Hidden items fade to opacity 0
  over 200 ms and are then clipped to nothing, so clicks reach the desktop;
  their own `visible` logic is untouched, and DING keeps running. While
  hidden, a right-click on the desktop opens GNOME's background menu, which
  gets Show Desktop Items at the top. The state (`items-hidden`) and the
  shortcut (`toggle-items`) are in the schema
  `org.gnome.shell.extensions.beslintu-desktop`; hidden stays hidden across
  logins. A window or card that appears while hidden is hidden 0.2 s and 2 s
  later. On by default; the look login script turns it on once for existing
  users. `tests/headless-shell/run desktop` tests it in a real Shell.
- Living wallpaper (spec 020, `living-wallpaper@beslintu.github.io`,
  `beslintu-look`): on Beslintu's eclipse wallpaper (shown as "zoom"), two
  copies of the corona, cut from the lock image by
  `scripts/make-living-wallpaper`, turn opposite ways over the picture's own
  corona (240°/min and 144°/min), breathe (±55 % over 5 s) and swell with
  each breath (the first copy up to 8 %, the second 4 %; the corona picture's
  disc and its bright ring are transparent, so no second disc or ring shows),
  20 times a second (round 3: the owner's "Middle" from the prototype, made
  stronger and smoother on the real screen); the stars move 10 times a
  second, every frame while an event plays on their screen (spread over the
  whole screen, each of their steps redraws all of it). The ring itself ripples: a small
  shader over a copy of GNOME's background in the square round the disc
  (`RimEffect`) reads the glow just outside the disc's edge a little further
  in or out, by a slow wave, and a soft light runs round it; inside the edge
  nothing moves, so the disc stays a perfect circle. The stars' sky pictures
  in that square sit in it too, and those on the ring itself are left out. The picture's 300 brightest stars (above the hills, clear of the
  glare) twinkle, each with its own rhythm, and swirl clockwise round the sun,
  every star at the same speed, 6 picture px a second (about 3 px/s on a
  3440x1440 screen), fading out over the last 30 px of each part of its way. Over each star's place in the picture lies the
  sky behind it (from a median filter), which hides it once faded in; the
  star itself is a picture of the star alone (on transparent, made so that
  over its own sky it gives the star back) that moves along its circle,
  twice: once for the star, dimmed by up to 0.45 for the twinkle, once more
  in part for the twinkle's extra light. A star keeps its distance from the
  sun; only the parts of its circle in the sky count (`starArc`): it fades
  out as it sinks behind the hills (on the right) and comes back where its
  circle next rises out of them (on the left) or comes back onto the
  picture (off screen), so the sky never empties. The stars' clock is the
  screen's, so they don't drift while unseen. Everything starts at opacity 0
  and fades in over 3 s, so the first frame is the still picture.
  Events play one at a time on one running screen, on average every
  25 s (12.5-37.5 s, weights ship 3, shooting star 3, nova 2, black hole 1, only
  those that exist; half as often on battery, never while stopped), placed
  in open sky: on the screen, clear of the sun's glare (1.3 x its radius) and
  above the hills' ridge line from `stars.json`. While a ship or shooting star
  moves the timer runs at 30 fps. The shooting star is one
  stretched, turned and faded streak picture. The far-away ship is one
  moving, fading actor holding its hull lit from eight directions (the two
  nearest the sun's direction crossfaded, so its light turns slowly as it
  passes) and its glowing parts; nothing on it blinks. The nova grows,
  shrinks and fades a halo and spikes in white, pink and red (crossfaded as
  it cools) and a slowly turning shell, over one of the picture's stars.
  The stars react to the event playing on their screen (`reaction()`, round
  2, strength 1): a black hole slowly draws the stars within 3 L into a
  swirl, pulled in and turned round it, and hides those in its shadow; a
  nova's light spreads at 70 px/s from 2.5 s, brightening the stars it
  reaches and nudging them outward; a shooting star makes the stars within
  16 px of its path flare and fade over about a second (it lasts 0.9 s
  longer for that); a ship's wake makes the stars 120 px behind it shimmer.
  Each effect is nothing at the event's start and end and changes smoothly;
  a move is shortened to the star's room, so no star is pushed onto the sun
  or into the hills. Light above a star's full brightness shows as a slightly
  larger star. The black hole's lens also holds the stars' sky pictures, so
  it never shows a star where the picture had it before the drift.
  The black hole (50 s) is a frame tilted with its disc and mirrored for its
  brighter side, holding its glow, its far side and front half in eight
  phases of the flowing clumps (crossfaded in turn), its shadow and photon
  ring (grown with the shadow). The bending of space is the one shader: a
  `Shell.GLSLEffect` magnifying a `Clutter.Clone` of GNOME's own background in
  a 2 x 6.5 R square below the stars, fading to the untouched picture at its
  edge, only while space is bent. If it can't be made, the black hole shows
  without it. `startEvent('hole', {lens: false, at: ms})` for tests. `startEvent(kind)` on the
  extension object starts one now (Looking Glass, tests); not in any UI. They sit in a layer per screen just
  above GNOME's background actors, below DING and the cards; the GPU only
  turns and fades them, so only the square around the sun is redrawn. The
  copies fade in over 3 s, so the first frame is the still picture. A screen
  whose desktop a maximized or full-screen window hides stops; the screen
  shield, a blanked screen (Mutter's PowerSaveMode) and the power
  saver profile stop every screen. The overview and a workspace switch (a
  three-finger swipe) draw their own still backgrounds: each gets a live
  `Clutter.Clone` of its screen's layer (in the overview zoomed into its box as
  GNOME zooms the picture, `coverCopy`), and while one shows every screen
  runs; on battery (UPower) it runs at 12 frames a
  second and the events come half as often (5 made the corona jerk; each
  frame a second costs about 0.04 W on this laptop, so 20 was over 0.5 W). All stopped means no timer at all; each screen's clock moves only
  while it runs, so it carries on without a jump. Changes are read from Shell
  signals and D-Bus properties, coalesced into one check when idle. It also
  runs on another file holding the same picture (the owner's own copy with a
  name on it): same size, and the sun's area at 1/20 size, decoded off the
  main thread once per file, matches a grey fingerprint in `corona.json`.
  Another wallpaper or layout removes the layer; any error does too. Desktop session
  only. Decisions in a pure `motion.js` tested with gjs; on by default, turned
  on once per user by the look login script. A Wallpaper tile in the
  top-right menu (spec 030, shown only while the eclipse is the wallpaper)
  cycles Off, Normal and Fast; the step is the `mode` key of
  `org.gnome.shell.extensions.beslintu-wallpaper`. Off removes the layer; Fast
  runs every clock 1.5 x as fast and counts the wait for events down twice as
  fast, at the same frame rate. Until the user picks a step (no user value), a
  cost check decides: after 60 s at the full rate, with 5 s without input, it
  reads the Shell's CPU time (`/proc/self/stat`) for 15 s running and 15 s
  paused (no new events meanwhile); if nobody touched the PC and it still
  runs, the difference above 15 % of a core turns it off for the login and the
  tile says "Off (too heavy)". A dropped check is tried again (5 times); a
  change of screens checks again. One journal line gives the cost. `tests/headless-shell/run
  wallpaper` tests it in a real Shell.
- Files right-click actions (spec 017, `beslintu-look`): one nautilus-python
  extension, `beslintu-files.py` (English and Danish), adds Copy path (files,
  folders and the folder's background), Open as administrator (folders, via
  gvfs `admin://`, which asks for the password) and Make picture smaller (JPEG,
  PNG, WebP: `/usr/lib/beslintu/shrink-picture` saves a copy at most 1920 px
  wide as "name (smaller).ext" with GdkPixbuf and tells the user in a
  notification; the original is never touched). Needs python3-nautilus
  (Recommends).
- Full app names (`full-names@beslintu.github.io`, `beslintu-look`): names in
  Show Apps, its folders and search wrap onto more lines instead of ending in
  "…" (GNOME does that only under the mouse), and use nearly the whole tile.
  Icon sizes and the grid stay GNOME's. `tests/headless-shell/run names`
  checks that no name is cut or overlaps, on any screen size and language.
- Volume boost (`volume-boost@beslintu.github.io`, `beslintu-look`): a button
  in the system menu that flips GNOME's own overamplification setting, so
  Settings > Sound always agrees and GNOME's slider stretches to 150 % by
  itself. Off by default. Switching it off brings a volume above 100 % back to
  100 % (GNOME would leave it that loud). `tests/headless-shell/run volume`
  tests it with a private sound server and a fake speaker.
- Keep awake (`keep-awake@beslintu.github.io`, `beslintu-look`): a button in
  the system menu that holds an idle inhibitor from GNOME's session manager
  while it is on, so the screen doesn't dim or lock and the PC doesn't suspend
  by itself; a cup in the top bar shows it is on. Suspending by hand and the
  laptop lid still work. Off at every login; runs on the lock screen too, so
  Super+L doesn't end it (decision 0084). `tests/headless-shell/run awake`
  tests it with a stand-in session manager.
- Quick Menu (`quick-menu@beslintu.github.io`, `beslintu-look`): tidies the
  system menu. Plain on/off toggles (no menu arrow: Dark Style, Night Light,
  Do Not Disturb, Airplane Mode, Keep awake, Volume boost, Desktop Items, and
  any later one) become round icon buttons in a row under the tiles; hover or
  keyboard focus shows their name and subtitle. Tiles with an arrow keep
  their size. It makes GNOME's 2-column grid 8 columns (tiles span 4, icons
  1) without changing the menu's width, and calls GSConnect "Devices"
  (decision 0085). `tests/headless-shell/run compact` tests it.
- `beslintu-hardware` (desktops, spec 013) carries the **Fans menu**
  (`fans@beslintu.github.io`): a "Fans" toggle in the system menu (Quick
  Settings, top right) with the active mode as subtitle; its menu switches
  Quiet / Balanced / Performance in one click by running
  `pkexec /usr/lib/beslintu/hardware/fans set <mode>` (a polkit rule spares
  the active local user a password). The toggle has no "off": its body opens
  the menu, and "on" only means a mode is active. It only reads the helper's
  `/run/beslintu-fans/status.json` (when the menu opens and every 10 s):
  hidden while `ready` is false or the file is missing; with no fan Beslintu
  can drive (`fans` 0) no modes, subtitle "BIOS control". "Control case fans
  too…" (runs `/usr/lib/beslintu/hardware/case-fans`) shows only when the
  board needs an extra driver that isn't installed. Its logic lives in a pure
  `fans.js` tested with gjs; `tests/headless-shell/run fans|fans-bios`
  drives it with a fake helper. The look login script turns it on once where
  it is installed, so turning it off sticks.
- `beslintu-handheld` (a ROG Ally only, spec 021): `vendor-apps` installs it
  once when the DMI names a ROG Ally (RC71/RC72); removed, it stays removed.
  The root helper `/usr/lib/beslintu/handheld/handheld` drives the kernel's
  drivers: `asus-armoury` firmware attributes for the power limits (SPL; SPPT
  and FPPT keep the driver's default ratios, all within its min/max) and GPU
  memory, `asus_custom_fan_curve` for the fan curve, cpufreq boost, and
  power-profiles-daemon for the firmware profile. **Manual** is the
  performance profile plus the user's limit (battery 15 W and plugged 25 W
  until changed) and fan curve; it remembers the mode before it and gives it
  back when left. Every curve is made safe before it is written (8 points,
  never slower when hotter, full speed by 85 °C); a failed write puts the
  firmware curve back. State in `/var/lib/beslintu/handheld/`, status for
  the session in `/run/beslintu-handheld/status.json`. A polkit action lets
  the active local user run it without a password. Manual is applied again at
  boot (`beslintu-handheld.service`, only with `asus-armoury`), on charger
  change (udev) and after sleep (system-sleep hook); removal leaves Manual
  first. `tests/handheld.py` runs it against a fake Ally tree.
  Its Shell extension (`handheld@beslintu.github.io`) adds **Manual** and
  **Settings…** (opens Ally Control Center) to GNOME's own Power Mode menu instead of a menu of
  its own: it hooks the toggle's `_sync` (no second toggle, GNOME's three
  modes stay as they are). While Manual is on it is the checked item, the
  toggle's subtitle says Manual and the top bar shows `speedometer-symbolic`;
  choosing a GNOME mode there, or any other profile becoming active, leaves
  Manual. Its logic lives in a pure `menu.js` tested with gjs;
  `tests/headless-shell/run handheld` drives it with a fake helper on this
  PC's real power profiles daemon. The look login script turns it on once
  where it is installed.
  **Ally Control Center** (`ally-control-center`, GTK 4 and libadwaita in
  GJS, app id `org.beslintu.AllyControlCenter`, in Show Apps only where the
  package is installed) is one window with a sidebar of pages; Performance
  has Manual, the power limit on battery and plugged in (sliders within the
  driver's range, sent once they rest), the fan curve (points dragged up or
  down; later points rise and earlier ones fall with it; Reset gives the
  helper's default; a touch anywhere takes the point of that temperature and
  the graph keeps the touch, so the page doesn't scroll), CPU boost, and the graphics memory (0 shown as Auto,
  used after a restart, with a Restart… button). It keeps no settings: it
  reads the status file (on change and every 5 s) and runs the helper
  through pkexec for each change. `--toggle` (the Armoury Crate button)
  closes it when in front, else opens it or brings it forward. Wayland lets
  only the shell bring a window over another one, so `--toggle` asks the
  handheld extension first (D-Bus `org.beslintu.Handheld.ToggleApp` at
  `/org/beslintu/Handheld` on the shell's connection), which closes,
  raises or starts it; without the extension the app does what GTK can.
  Its logic lives in a pure `model.js` tested with gjs
  (`tests/ally-control-center.js`); `tests/headless-shell/run ally-app`
  changes a limit by keyboard and toggles it in front, closed, behind a game
  and minimized.
  **The Ally's buttons** (Linux 7.0, the N-KEY Device): Armoury Crate sends
  `KEY_PROG1` (XF86Launch1), Command Center `KEY_F16` (XF86Launch7 in the
  keymap), both back paddles `KEY_F15` (XF86Launch6, the same code; both
  open the app grid, next to Super+A, also over a game where the pad's own
  buttons belong to the game). No hwdb is needed. Armoury Crate is a custom shortcut "Ally Control
  Center" running `ally-control-center --toggle`, added once per user by
  look-setup where the app is installed (changeable in Settings > Keyboard);
  Command Center is added to GNOME's own Quick Settings shortcut by the
  package's gschema override, next to Super+S. GNOME's shortcut does nothing
  while the top bar is hidden by a fullscreen window, so the handheld
  extension shows the bar for as long as Quick Settings is open over a game.
  Over a game the extension also hides a pointer that has been still for
  2 s (mutter's cursor inhibit), and shows it again when it moves. Neither
  button works on the lock screen.
  **Profiles** (spec 027): named sets of Manual's limits, fan curve and boost,
  at most 10, kept in the helper's `state.json` (`profiles`, `profile`).
  `handheld profile save|use|rename|delete`; `use` turns Manual on with
  them, and `limit`, `fan-curve` and `boost` also change the chosen one.
  The Power Mode menu lists them under Manual (the chosen one checked and
  named on the toggle); Ally Control Center's Profiles group saves, switches,
  renames and deletes them. `tests/headless-shell/run buttons` presses them with GNOME's
  shortcut daemon running.
  **The Ally's controller** (spec 024): Linux sees it as an Xbox 360 pad
  (`xpad`, the fixed 045e:028e USB device), which games get as is. The
  controller helper (`/usr/lib/beslintu/handheld/controller`, Python with
  `python3-evdev`, started by XDG autostart, exits at once on anything but
  a ROG Ally) gives it a desktop mode: it grabs the pad and drives a
  virtual mouse and keyboard (uinput): right stick pointer (dead zone 15 %,
  squared speed curve, 900 points/s, moved by the handheld extension's
  PointerVelocity so GNOME's mouse acceleration doesn't stack on the curve;
  uinput steps at 1200 units/s only without the extension; decision 0079), d-pad and left stick arrow keys (the
  stick's key down past half a push, up under a third; the system repeats
  it), A Enter after the d-pad or left stick picked something and a click
  after the pointer moved, RB (R1) click, RT (R2) and B right-click, X the
  on-screen keyboard, Y Enter, View Escape, Menu the app grid (Super+A),
  LB/LT Alt+Tab forward and back (Alt held 0.8 s after the last press, A or
  RB picks at once; decision 0079). No scrolling of its own: a scroll wheel mixed with arrow keys made
  the app grid jump back to the page with the focus (seen on the Ally). In game mode it
  lets go and sends nothing. `controller-mode` (`org.beslintu.handheld`:
  auto, desktop, game) picks; in auto, a game window in front means game:
  the handheld extension follows the focused window (Steam, `steam_app_*`,
  Proton, umu, `*.exe`, Wine, gamescope, or anything fullscreen; `game.js`)
  and says so on the shell's bus (`GameInFront`, `GameInFrontChanged` at
  `/org/beslintu/Handheld`), which the helper asks at start and follows. A
  **Controller** tile in Quick Settings is lit while the controller works the
  desktop (subtitle "Auto · Desktop", "Desktop", "Game"); a tap flips that,
  its menu picks Automatic, Desktop or Game. Ally Control Center has a
  Controller page with the same choice and the desktop table.
  The Ally's ASUS driver reports a keyboard light (`asus::kbd_backlight`)
  that lights nothing, so the handheld extension hides GNOME's Keyboard
  toggle there (found by its `org.gnome.SettingsDaemon.Power.Keyboard`
  proxy; disable gives it back). Other PCs show it only where the driver
  reports a light.
  The pad is the user's through systemd's joystick rule and uinput through
  the package's own Ally-only udev rule (uaccess; Steam has one too), so no
  root part. A pad plugged into the Ally
  is removable and left alone. The rules are a pure core tested with
  recorded events (`tests/controller.py`); `tests/headless-shell/run
  controller` runs the extension and the real helper on a fake Ally pad.
- Quiet boot (`beslintu-base`, every machine): kernel options in
  `/etc/default/grub.d/80-beslintu-quiet.cfg`, appended after Ubuntu's and
  the owner's own, hide the text the splash doesn't cover (`loglevel=3`,
  udev and systemd status only on errors, no cursor). GRUB's menu is rebuilt
  only when the name or these options change.
- `beslintu-desktop`: metapackage for a normal machine (base + apps + look;
  recommends games).
- NVIDIA is not packaged; set up per machine with `ubuntu-drivers`
  (beslintu-games only adds the 32-bit half of a driver that is there).
- Internal disk is the default. Only the dev disk (external NVMe) installs
  `beslintu-portable`; every other machine keeps Ubuntu's internal-disk
  behaviour (host-only initramfs, hibernation available, normal USB power
  saving, default GRUB). Nothing in base or apps may assume a USB disk.

## Repo and channels
- Apt repo on GitHub Pages of `darkbepo/beslintu`, suites per Ubuntu release:
  `resolute-testing` (dev disk) and `resolute-stable` (everyone else).
- Packages are built and signed locally; the key never leaves the PC (backup
  off the dev disk). Promote testing → stable by hand.
- Package versions are dates (`2026.12.05.1`); the system reads as
  "Beslintu 26.04".

## Rules
- Every change that should reach other machines goes through this repo.
- Only visible branding is renamed; package names, Ubuntu servers and tools
  stay Ubuntu's. `/etc/os-release` keeps `ID_LIKE` pointing at Ubuntu.
- No secrets (Ubuntu Pro tokens etc.) in any package.

## Installing a machine
- The enclosure's Ventoy partition holds the Beslintu installer ISO (family
  machines; answer file `iso/autoinstall.yaml` inside it) and the stock
  Ubuntu 26.04 desktop ISO with the dev-disk answer file
  (`ventoy/script/beslintu-dev.yaml`), offered by Ventoy's auto-install menu
  next to the plain installer. Both answer files keep locale, keyboard,
  storage and identity interactive and set the rest; their late command writes a
  self-removing `beslintu-firstboot.service` and runs it in the new system,
  which runs the published `bootstrap.sh` (one install path for every route).
- `scripts/ventoy-setup` copies the dev-disk answer file and merges an
  auto-install entry per stock Ubuntu 26.04 ISO into `ventoy/ventoy.json`,
  keeping other settings. Family machines use the Beslintu installer ISO,
  which carries its own answer file; `scripts/build-iso` copies it into the
  Ventoy partition's `ISO` folder.
- `scripts/build-iso` repacks Ubuntu's 26.04 desktop ISO with `xorriso`
  (boot setup replayed) into `out/beslintu-26.04.x-amd64.iso` for family
  machines: `iso/autoinstall.yaml` at the root, and in `/beslintu/` the
  stable beslintu-base and beslintu-look plus the few packages they need that
  Ubuntu's live system lacks (found by following Depends against
  `casper/minimal.manifest`). The answer file installs those into the new
  system first, so an offline install starts as Beslintu; the first-boot
  service adds beslintu-desktop, the apps and any skipped Recommends once
  online. `tests/iso-check` checks a built ISO without booting it.
- When the disk also holds Beslintu, ventoy-setup adds a "Beslintu" entry to
  Ventoy's F6 menu (`ventoy/ventoy_grub.cfg`) that chainloads
  `/EFI/ubuntu/shimx64.efi` from Beslintu's EFI partition, found by its
  filesystem ID, and makes it Ventoy's default after 3 s (Esc: ISO list). A
  PC without a saved boot entry starts Ventoy's loader, the first on the disk.
  An F6 menu or default entry of the owner's own is left alone.
