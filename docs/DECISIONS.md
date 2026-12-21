# Decisions

Append-only, newest at the bottom.

## 0001: Specs and tickets live in docs/specs/
Work is tracked as local markdown specs and tickets in `docs/specs/`, never in
GitHub/GitLab issues, so every AI tool and the progress board can read it.

## 0002: Decision log replaces ADRs
Decisions are appended here instead of separate files in `docs/adr/`, to keep
one short, readable log.

## 0003: Beslintu is a package layer on Ubuntu LTS, not a fork
To turn the portable dev disk into an OS whose changes reach other machines as
system updates, Beslintu ships its changes as packages from its own signed apt
repo on top of Ubuntu 26.04 LTS. Ubuntu keeps doing security updates; image-based
updates were rejected as too much custom work on Ubuntu desktop.

## 0004: Public apt repo on GitHub Pages, testing and stable channels
The apt repo is served from GitHub Pages of a public `darkbepo/beslintu` (no
secrets in packages), signed with a key kept only on the PC. The dev disk runs
`testing`; other machines run `stable`, promoted by hand.

## 0005: Rebrand visible parts only
Everything a user sees says Beslintu; package names, archives and tools stay
Ubuntu's so updates keep working. Required anyway by Canonical's trademark
policy for a modified, shared system.

## 0006: Discord and Parsec are downloaded, not redistributed
Their licences don't allow redistribution and they have no apt repo, so
`beslintu-apps` ships a helper that fetches them from the vendors.

## 0007: Internal disk is the default; portable tweaks only on the dev disk
Only the dev disk runs from an external NVMe; family machines use internal
disks. So `beslintu-base` and `beslintu-apps` must keep Ubuntu's internal-disk
behaviour, and all USB-disk tweaks stay in `beslintu-portable`, installed only on
the dev disk.

## 0008: Build tools: debhelper, reprepro, podman
Packages are built with debhelper (standard, small), the apt repo is managed by
reprepro (keeps one version per suite, signs Release files, copies between
suites for promote), and the acceptance test runs in rootless podman with the
official `ubuntu:26.04` image so every release is installed on a clean system.

## 0009: Settings as /usr/lib drop-ins; hardware packages as Recommends
`beslintu-base` ships zram, sysctl and journald settings in `/usr/lib/...d/`, so
dpkg never asks about changed config files on unattended machines, and a
machine can still override them in `/etc`. Hardware packages are Recommends,
not Depends, so a machine can drop one (an Intel driver on an AMD box) without
losing Beslintu; the container test checks they exist instead of installing
them.

## 0010: Apps are installed by the vendor-apps helper, once each
Brave's and AnyDesk's repos only exist after `beslintu-apps` is installed, so
apt can't install them in the same run. The `vendor-apps` helper (bootstrap,
then a daily timer) installs Brave, AnyDesk, Discord and Parsec the first time,
never reinstalls one the user removed, keeps Discord and Parsec current, and
removes the Firefox snap only once Brave is in place. Beslintu ships its own
copies of the Brave and AnyDesk signing keys, so key changes come as updates.

## 0011: Clients update themselves with unattended-upgrades
Promoted changes and Ubuntu fixes must reach machines nobody maintains by hand
(G1). `beslintu-base` ships an unattended-upgrades drop-in that allows Beslintu,
Ubuntu `-updates`, Brave and AnyDesk on top of Ubuntu's defaults, daily, without
automatic reboots; Ubuntu's own tool and timers avoid a custom updater, and
removals stay manual because unattended-upgrades never removes packages.

## 0012: New machines install from Ventoy answer files
Setting up a client meant installing Ubuntu and then typing the bootstrap
command. Ventoy's auto-install plugin feeds the stock 26.04 desktop installer an
autoinstall file (as cloud-init NoCloud data) that keeps the personal questions
interactive and finishes with the published bootstrap via a self-removing
first-boot service, so no custom ISO is needed before M4 and offline installs
still end up as Beslintu.

## 0013: The installer keeps asking which disk to use
The desktop installer preselects the first disk, which is often the enclosure on
NVMe machines. The owner chose to keep choosing the disk by hand (by model and
size) rather than have the answer file pick the internal disk, so an unusual
machine never gets the wrong disk picked silently.

## 0014: The owner's desktop look ships as beslintu-look
The dev disk's look (Dash to Panel at the bottom, dark red Yaru, eclipse
wallpaper) lived in the owner's user settings, so no client got it. A new
package in beslintu-desktop ships it as system defaults, so every machine gets
it as an update and users can still change it. BESTV stays out of the public
repo because its package carries the stream access token; it is copied to the
Ventoy partition's APPS folder for installing by hand.

## 0015: Placeholder site at beslintu.polisi.dk
Beslintu gets a public face before it has an installer. A static page in
`site/` (Beslintu look, downloads marked "coming soon" until M4) is served by
the Caddy already running on the Mac mini, deployed with `scripts/site-deploy`;
the apt repo stays on GitHub Pages, so the site going down never affects updates.

## 0016: Status card is Beslintu's own GNOME Shell extension
Windows refugees want free space and temperatures at a glance (spec 003). An
own small extension in beslintu-look, reading only /proc and /sys, adds no
dependency and at worst gets disabled by a GNOME update; on by default, once
per user, so turning it off sticks. Disk temperature was dropped to keep it to
disks plus one CPU/GPU line.

## 0017: Login screen through Ubuntu's background keys, not a rebuilt theme
Spec 004 allowed rebuilding Yaru's greeter theme if nothing else worked. A
headless greeter test showed Ubuntu's shell honours `com.ubuntu.login-screen`
`background-picture-uri` with stock Yaru, so a GDM dconf drop-in is enough: no
copied theme to go stale on Yaru updates and no compiler dependency.

## 0018: Boot splash on Plymouth's two-step module, not a script theme
Spec 004 named a script theme. Two-step, which Ubuntu's own splash uses, shows
the same look (pulsing eclipse as its animation, wordmark below) and brings
Plymouth's tested password prompt, messages and update screens, where a script
theme would need all of those written and kept working by us (G2).

## 0019: Boot straight in, without text
The owner wants no menu to wait through and no text during boot or shutdown
(2026-12-07). The dev disk's menu stays reachable with Esc for one second
(needed on unfamiliar PCs) and shows by itself after a failed boot; every
machine gets kernel options that leave only the splash on screen, while errors
still reach the journal and Esc during the splash shows the text.

## 0020: Floating keyboard from GJS OSK, vendored
GNOME's built-in keyboard only appears when an app reports a focused text field
(Brave doesn't), and the owner wants a keyboard that floats and opens on demand
(2026-12-07). GJS OSK (GPL-3, a GNOME Shell extension, supports Shell 50) is
vendored in beslintu-look like Dash to Panel, as add-on keyboards outside the
shell can't type on Wayland; its only subprocess unpacks its own keycode archive.
Patched in one place: a grip on its move bar (stylesheet.css, grip.svg and a
larger icon size in extension.js) so it is clear the keyboard can be dragged;
reapply when updating the vendored copy.

## 0021: SSH card on the dev disk, stacked above the desktop icons
The owner wants saved SSH hosts one click away on the dev disk, with the name
to tell Claude visible (2026-12-07). It ships in beslintu-portable (dev disk
only) as Beslintu's own extension; unlike the status card it takes clicks, so
it sits above DING's desktop window instead of in the background layer.

## 0022: The login keyring has no password on automatic-login machines
The desktop PC logs in without a password, so nothing unlocks the login
keyring and Brave and other apps keep asking for it; the owner wants no such
prompts (2026-12-07). beslintu-apps asks for the password once and removes the
keyring's password, so saved secrets are stored unencrypted in the user's home
folder. That adds little risk on a machine anyone at the keyboard can already
open; machines with a password login keep an encrypted keyring.

## 0023: The login avatar sits in the eclipse through a login-only image (replaced by 0024)
The owner wanted the login avatar inside the eclipse. GNOME Shell places the
password prompt's avatar 95 px above the screen's middle at any size, while
a "cover" background scales with the screen height, so a login-only copy of
the lock image with the sun at 40% of its height (and a slightly bigger sun)
keeps the avatar inside the disc from 800 to 2160 px tall, without touching
the theme (0017).

## 0024: The login eclipse is drawn by a login-screen extension
A shifted background (0023) can't follow the avatar, which GNOME places in
pixels while the background scales with the screen; the owner found it
awful. A small extension running only in GDM draws the eclipse behind the
avatar instead, from a sky without the sun and a separate eclipse sprite
cut from the lock image; GDM's own background stays the lock image so a
broken extension falls back to it. The cutting script needs numpy and scipy
on the PC that makes the images only; the packages don't.

## 0025: TV colour range decided by the EDID flag, else by asking once
A TV can't report which colour range it expects, and full range on a TV that
expects limited crushes dark detail (2026-12-09). Full range is applied only
when the EDID's CTA video capability block marks the range selectable, or
after the user sees all squares on a dark test card; the owner's Samsung has
no flag, so the check is what helps it. Applied per session, not saved.

## 0026: Ubuntu's welcome pages, updater pop-ups and SSH texts are switched off, not rewritten
The last Ubuntu rows on the branding checklist were Ubuntu Pro and Insights
pages in the first-login welcome, Software Updater's own windows (and its
offer of the next Ubuntu release, which Beslintu's suites don't follow), and
Ubuntu's links and Pro advert in the SSH message. Beslintu turns these off
with Ubuntu's own switches (vendor.conf, update-notifier settings,
`Prompt=never`) and diversions, adding only one SSH line of its own, because
Beslintu already updates by itself and the rest is Ubuntu advertising; the
apps themselves stay installed so nothing that depends on them breaks.

## 0027: The portable disk boots Beslintu through Ventoy's menu
On a PC that has never seen the dev disk, the firmware starts Ventoy's loader
(the first EFI loader on the disk) and Beslintu wasn't offered (owner,
2026-12-09, second L14). Ventoy's F6 menu now gets a Beslintu entry, opened by
default after 3 s, rather than changing Ventoy's own files or the partition
order, so Ventoy updates and the ISO menu keep working.

## 0028: The installer ISO is Ubuntu's ISO repacked with xorriso
M4 needs a Beslintu installer ISO (owner, 2026-12-09). `xorriso` (a dev-side
tool on this PC only) copies Ubuntu's official desktop ISO, replays its boot
setup unchanged and adds the answer file and Beslintu's packages, so Secure
Boot and Ubuntu's tested live system stay as they are; building a live
system from scratch would be far more to maintain.

## 0029: The installer ISO is downloaded from beslintu.polisi.dk
The site (0015) becomes a single download page and hosts the ISO itself:
`scripts/site-deploy` sends it to the Mac mini's Caddy next to the page.
GitHub Pages can't take a 6.5 GB file, and the apt repo still never depends
on the site.

## 0030: Games come in a removable beslintu-games package, run by vendor-apps
Spec 010 wants Steam, Epic/GOG and double-clicked Windows games without
setup on every family machine (G5). A separate package keeps it removable;
vendor-apps installs it once and runs its steps, so existing machines get it
and removed apps stay removed, as for Discord and Parsec. Steam comes from
Valve's repo (newer than Ubuntu's, updated by apt); Beslintu's copy of the
source is used only for the first install, because Steam's package adds the
repo itself. i386 is turned on by the helper, not in a maintainer script
(dpkg holds its lock there), and stays on after removal.

## 0031: Beslintu keeps one GE-Proton per machine for double-clicked games
umu-launcher fetches Proton per user through GitHub's API, which some
networks refuse (seen here) and which would download it again for every
user. vendor-apps instead installs GE-Proton (Valve's Proton plus game fixes
and codecs) once, checked against its release checksum, and run-windows
points umu at it. GameMode wraps double-clicked games only: Steam has no
global launch option and Heroic's setting lives in its own config.


## 0032: umu-run gets an AppArmor profile like Ubuntu's Steam one
Ubuntu only lets programs with an AppArmor profile use unprivileged user
namespaces, which Proton's container (pressure-vessel) needs; Ubuntu ships
such a profile for Steam but not for umu-launcher. beslintu-games ships the
same kind of allow-everything profile for `/usr/bin/umu-run`, so
double-clicked games start; nothing else gets the exception.


## 0033: Recommends added later are installed once by vendor-apps
unattended-upgrades upgrades packages but doesn't install Recommends a new
version adds, so existing family PCs would never get the new printer drivers,
LibreOffice or GSConnect. Each package lists such names in
`/usr/lib/beslintu/install-once.d/`, and vendor-apps installs each once
(marked like the apps), so a package the user removes stays removed.

## 0034: Free metric-compatible fonts instead of Microsoft's core fonts
`ttf-mscorefonts-installer` needs Microsoft's licence accepted on every
machine and downloads from SourceForge at install time. Carlito, Caladea and
Liberation 2 have the same metrics as Calibri, Cambria, Arial, Times New
Roman and Courier New, so documents keep their layout, and fontconfig maps
the Microsoft names to them.

## 0035: Battery care through UPower, once per battery
UPower's charge threshold is the same setting as GNOME's Settings > Power
switch and it remembers it. Beslintu turns it on once per battery at boot and
never again, so the family can switch it off for a trip and it stays off.

## 0036: Disk cleaner cleans early, warns late, never deletes own files
Cleaning caches is harmless, so it starts under 10% or 5 GB free; the warning
waits until under 5% and under 10 GB, so big disks don't warn with lots left.
Only caches, logs, crash reports and old snap revisions go. Disk health for
NVMe comes from udisks (no smartmontools), because GNOME's notifier only
reads SATA SMART.

## 0037: Power on the card is an estimate from sensors, measured on battery
No PC reports its wall power, so the card adds the CPU (RAPL, or an AMD
APU's PPT) and discrete GPU figures to a fixed 25 W for the rest of a
desktop (CPU and GPU divided by 0.88 for the power supply) or 4 W for a
laptop, marked "≈"; a laptop on battery shows the battery's measured figure.
RAPL stays root-only (PLATYPUS); a root service shares only a rounded 5 s
average.

## 0038: Lights and fans through OpenRGB and CoolerControl, desktops only
Beslintu doesn't write its own RGB or fan apps: OpenRGB (Ubuntu's archive)
and CoolerControl (its own apt repo, an outside source like Valve's) do the
work, and Beslintu adds only a profile applied at login and wake, three fan
curves and a Quick Settings menu. RAM lighting is DDR4-only and never uses
`acpi_enforce_resources=lax`, because that lets two drivers fight over the
SMBus. The extra case-fan driver needs a Secure Boot key, so it is opt-in
from the Fans menu and never prompted; skipping it changes nothing.

## 0039: Power and temperatures every 3 s instead of 5 s
On battery, a laptop's own reading only changes every few seconds (about 8 s
on the ThinkPad), and the meter's 5 s average plus the card's 5 s redraw added
up to 10 s more, so a change like screen brightness took up to 20 s to show.
Both now run every 3 s: the card follows changes sooner, at the cost of a
slightly jumpier number and a few more small file reads. A 3 s average
rounded to 0.1 W is still far too coarse for the attacks that made RAPL
root-only (0037).

## 0040: One updater, Beslintu's own
Software Updater only updates apt packages; new Beslintu packages, Discord,
Parsec, Proton and snaps waited for the daily helper run or a reboot. The
Beslintu Updater runs all of it in one click and takes Software Updater's
place in the app grid (diverted, still installed for update-notifier). It
always asks for the admin password, so nobody at the PC installs things
without it, and asks before any update that removes packages.

## 0041: New Document templates are Word, Excel and PowerPoint files
The right-click "New Document" menu in Files offers the same formats
LibreOffice saves by default on Beslintu (spec 011), not OpenDocument, so a new
file opens for anyone it is sent to. They are copied into each user's own
templates folder once, because GNOME reads no system-wide one.

## 0042: App names change through copies Ubuntu's session reads first
Renaming or hiding an app by diverting its menu entry (as done for Software
Updater) breaks default apps and Settings' own links, and can't reach snaps.
Copies with the same file name in `/usr/share/ubuntu/applications` shadow the
originals for both, survive updates, and are gone when the package is.
Technical apps go in a folder rather than hidden, so search still finds them.

## 0043: Wrap app names instead of shortening them
GNOME cuts names after about 11 characters, which hides the part that explains
the app. A small extension wraps them, so it also helps apps we don't rename
and the longer Danish names; shorter names would have lost the explanation.

## 0044: Universal Edit opens files, with its own editors
One app shows and edits nearly every file. ArtCraft's apps were left out (by
their own roadmaps alpha, with open bugs that damage files), and GIMP, Kdenlive
and the like too: the owner wants Universal Edit's own editors. Office files
stay in LibreOffice, which keeps what Universal Edit's document editor can't.
System-wide defaults instead of the app's own switch, so removing it or
choosing another app needs no clean-up. It comes from GitHub releases because
its apt repository was never published (no signing key).

## 0045: Universal Edit on every PC
After a trial on the testing laptop (2026-12-12 and 13), with 1.2.3 fixing the
3D view on Ubuntu 26.04, the owner opened it to the stable channel too. Same rules
as on testing: 4 GB free first, checksum checked, never back once removed.

## 0046: Windows' shortcuts and Files actions as defaults
Family members come from Windows (spec 017). Beslintu gives them Windows' keys
for Files, Settings, screenshots and the Task Manager, and three Files actions
written by us (no third-party Files extension), as defaults a user can change.
Super+V moves from notifications to clipboard history; Super+M stays.

## 0047: Our own clipboard history, memory only
Windows users expect Win+V (spec 018). The extensions on offer keep history on
disk or need settings; ours keeps 25 items in memory only and skips
password-manager copies, so nothing secret outlives the session.

## 0048: Patch GJS OSK for touch and the lock screen instead of replacing it
On the ROG Ally (no keyboard) tapping a field never opened the floating
keyboard on Shell 50 and it was switched off on the lock screen, so the Ally
couldn't be unlocked after sleep (spec 019). GNOME's own keyboard would only
appear in touch mode, which a plugged-in dongle turns off, so we keep GJS OSK
and patch it (last input device from the backend; user, lock and login screen
modes) rather than switch keyboards.

## 0049: Small screens' scale as a system default layout, written at boot
The ROG Ally's 7" 1080p screen started at 100 % (spec 019). A boot step
writes Mutter's system-wide `/etc/xdg/monitors.xml` for a small built-in panel
rather than changing each user's settings: it also covers the login screen,
and a user's own layout always wins, so an update never overrides a choice.

## 0050: The living wallpaper moves pictures over GNOME's own background
The owner wanted the eclipse wallpaper alive at almost no power cost (spec
020). Instead of a video or a redrawn wallpaper, a Shell extension lays a few
prebaked pictures over GNOME's untouched background and only turns, fades and
moves them, so Mutter redraws just the small areas that change; the look was
settled in a throwaway browser prototype first.

## 0051: The living wallpaper recognises its picture, not its file name
The owner's desktop uses their own copy of the eclipse with their name on it
(spec 020). Names can't tell that copy from their older eclipses, whose corona
is drawn differently and would not line up, so a 64 x 64 grey fingerprint of
the sun's area at 1/20 size decides, checked once per file off the main thread.

## 0052: Stars twinkle through a bright and a dark overlay, not a redrawn sky
Twinkling needs a star both brighter and fainter than in the picture, but the
layer can only draw over GNOME's background, not add light to it. Two small
pictures per star (the star brighter, the sky without it) faded in turn do
both, leave the still picture exactly as it is at opacity 0, and avoid a
second full-screen sky layer (spec 020, ticket 03).

## 0053: The black hole bends a clone of GNOME's background with a shader
Bending the stars needs the sky behind the black hole, which the layer
doesn't have (spec 020, ticket 06). Decoding the 6880 px wallpaper again would
stall the Shell, so a `Clutter.Clone` of the screen's own background actor,
clipped to the hole's small square, goes through a `Shell.GLSLEffect`: only
that square is rendered offscreen, only while space is bent.

## 0054: Drifting stars keep their distance and wrap round the sky's parts of their circle
A plain turn of the sky (spec 020, ticket 09) would empty it within an hour:
the picture has no stars below the hills to rise in their place, and most far
stars' circles run off the picture's top. So each star moves only along the
parts of its circle that are in the sky, end to end: it sets behind the
hills and rises again on the other side, or leaves the picture and comes
back elsewhere, always out of sight. The original stars stay hidden under
their sky pictures; the moving star is the star alone on transparent.

## 0055: Star reactions are plain functions of the event's time, drawn on the moving star pictures
The stars react to the events (spec 020, ticket 10) through `reaction()` in
`motion.js`, from the event's time and the star's place, so they replay the
same at any frame rate and are tested without a Shell. A star's move is cut
to its distance from the sun and the ridge rather than dropped, so it never
jumps; brightness above full shows as a slightly larger star, since an
actor's opacity stops at 255.

## 0056: The stars swirl at one speed and the corona swells, so the motion is seen without looking for it
After round 2 was released (spec 020) the owner saw no star move and had to
look hard to see the corona change. A rigid turn of the sky moves the stars
near the sun slowest, where the eye is drawn, so now every star moves at
6 picture px a second, and the turning corona also grows and shrinks with
its breath, since a change of size is what peripheral vision notices.

## 0057: The Ally's performance controls are Beslintu's own, on the kernel's drivers
Armoury Crate's power modes, TDP and fan curve (spec 021) could come from
Handheld Daemon, asusctl or Beslintu's own tools. Linux 7.0's asus-armoury and
asus-wmi already drive the Ally's limits, GPU memory and fan curve, so a small
root helper plus GNOME's own Power Mode menu does it with no outside daemon and
no second UI; decided for this spec only (the controller may still use
Handheld Daemon).

## 0058: Manual joins GNOME's own Power Mode menu
Spec 021 wants Manual next to GNOME's modes. The extension hooks GNOME's Power Mode toggle (`_sync`, `_syncProfiles`) instead of adding a second toggle, so there is one place to pick a mode and GNOME's own modes behave as before; the cost is a dependency on GNOME Shell internals, checked by the headless scenario on each GNOME release.

## 0059: The shell brings Ally Control Center forward, not the app
On Wayland, mutter only marks a window as wanting attention when another app asks to raise it, even with the activation token of a shell launch (seen in the headless test, behind a game and when minimized). So `ally-control-center --toggle` asks the handheld Shell extension over D-Bus to close, raise or start the app, and uses GTK's own present only when the extension isn't running; the Armoury Crate button then works over a full-screen game, as spec 021 asks.

## 0057: 20 fps on battery too, and the ring ripples outside the disc instead of copies swelling over it
After round 3 the owner found the sun choppy on battery (5 fps) and the swollen
corona copies' rings stacked beside the real one. The wallpaper now draws 20
frames a second on power and battery alike (battery only halves the events),
the corona copies leave out the disc's bright ring, and the ring itself
ripples through a small shader over GNOME's background that only touches the
glow outside the disc's edge, so the disc stays a perfect circle.

## 0058: The living wallpaper may cost 0.5 W, and its stars move at 10 fps
The owner raised the limit from 0.3 W to 0.5 W for a smoother sun (spec 020,
round 3). To stay under it, the stars, spread over the whole screen, move 10
times a second (every frame during an event), while the small sun runs at
20; this nearly halved the Shell's processor time in the test session.

## 0059: 12 fps on battery
Halving the stars' work did not lower the power on the laptop (0.8 W at 20 fps):
what costs is how often the screen is redrawn, about 0.04 W per frame a second.
On battery the wallpaper now draws 12 frames a second, the stars moving with
each, to stay under the owner's 0.5 W; on power it stays at 20.

## 0060: Desktop items are hidden, not turned off
Hiding the desktop icons and cards (spec 022) leaves DING and the cards
running and only makes them see-through and unclickable: turning DING off
is slow to undo and changes the user's extension list, and the cards
already show and hide themselves by what they have to show.

## 0061: The Armoury Crate button is a custom shortcut added by look-setup
Spec 021 named a gschema override for both buttons, but custom shortcuts live at per-shortcut dconf paths that overrides can't set. Like Ctrl+Shift+Esc, look-setup adds it once per user (changeable or removable in Settings > Keyboard, never added back); the Command Center button joins GNOME's own Quick Settings shortcut, which an override can set.

## 0062: A Beslintu icon theme on top of Yaru, for the desktop Trash
Ubuntu's desktop icons offer delete only in a right-click menu, which touch can't open on the ROG Ally; their Trash icon, which Ubuntu hides, takes drops by touch. Beslintu shows it, and gives it its own bin through a small `Beslintu` icon theme that inherits Yaru-red-dark, rather than changing Yaru's files; Settings' accent choices still switch to plain Yaru.

## 0063: Beslintu patches Ubuntu's desktop icons for touch, only when the patch fits
DING (GTK 3) opens its menus only on the right mouse button, so by touch nothing could be renamed or deleted on the desktop. Beslintu adds a long press with a patch applied at install and after each Ubuntu update of DING, only when `patch --dry-run` succeeds, keeping Ubuntu's files to put back; an update it doesn't fit leaves DING as Ubuntu shipped it, so an update can never break the desktop (G2), at worst the long press is missing until Beslintu catches up.

## 0064: qBittorrent is the torrent client
The owner asked for the best torrent client on every PC. qBittorrent (Ubuntu universe) is the most complete free client, with no ads, and opens magnet links; Fragments fits GNOME better but pulls in transmission-daemon, a system service that runs all the time. It is a Recommends of beslintu-apps and installed once on existing machines.

## 0065: The Ally's controller modes are Beslintu's own helper
The Ally's controller worked only in games. Handheld Daemon and InputPlumber add desktop modes but are big root services outside Ubuntu with their own settings screens; a small user-session helper on Ubuntu's python3-evdev grabs the pad and drives a virtual mouse and keyboard, as decision 0057 did for power (spec 024). Back paddles, gyro and remapping may still come from elsewhere later.

## 0066: Beslintu's Proton lives in /var/lib, not /usr
Windows programs stopped starting (exit 127): umu now runs Proton in Steam's steamrt4 container, which refuses paths under /usr as reserved, so Proton in /usr/lib/beslintu/proton was invisible inside it. It moves to /var/lib/beslintu/proton (data the helper downloads and manages); a copy in the old place is moved once, not downloaded again. Amends 0031.

## 0067: The floating keyboard opens only where an app wants typing
It opened on any touch while a text box had the focus, so taps in qBittorrent's list and scrolling text brought it up. Apps that ask for the keyboard are followed; the rest are judged by the tap: in the shell's own field, any tap that keeps a text box focused in a browser (browsers drop the focus elsewhere and report nothing for a tap in an empty part of a text box), and the text cursor's line in other apps. In another app, a tap far from the cursor may need a second tap on its line.

## 0068: Automatic updates also run on battery, from 50 %
Ubuntu installs updates once a day around 06:00 and only on mains power, so the owner's laptop, unplugged at 06:55 on 2026-12-16, sat two days behind stable (G1). Beslintu lets the download and the install run on battery with at least 50 % left, and tries a skipped install again every hour from 07:00 to 23:00; Ubuntu's own day stamp keeps it to one install a day. Below 50 % they still wait for the charger, so an update never dies with the battery (G2).

## 0069: Windows games get Beslintu's Proton everywhere, at the screen's DPI
Heroic picks its Windows runner once, from a `wine` command Beslintu doesn't have, so its Windows games could not start; and on a scaled screen GNOME has X11 apps draw at 200 % (Xft.dpi 192) while Wine drew at 96 DPI, so Windows programs came out half size. Beslintu's Proton is linked into /usr/share/steam/compatibilitytools.d, where Heroic and Steam look; a login step sets it as Heroic's runner only when Heroic has none that works; and run-windows sets the prefix's LogPixels to Xft.dpi before a program starts.

## 0070: Game windows are tied to their app entries
Running Steam games and installed Windows programs showed in the dock as a gear with no name: Steam names a game's window `steam_app_<id>` but writes its shortcut without `StartupWMClass`, and Wine names a window after its .exe. A user path unit adds `StartupWMClass` to Steam's shortcuts as they appear, and run-windows writes it into its own entries, with the program's icon taken from the .exe's resources (pure Python, no icoutils, which pulls in Perl's web libraries).

## 0071: Installers' desktop shortcuts show on the desktop
A Windows installer's desktop shortcut lands in the prefix's `users/*/Desktop`, which nobody sees. run-windows' sync turns each into a trusted launcher in the real desktop folder, once: one the user deletes stays deleted (names placed are kept in the prefix), a file of the user's own is left alone, and it goes when the program's shortcut goes. The sync also runs at login, so programs installed before this get their icons too.

## 0072: The living wallpaper keeps moving in swipes and the overview
A workspace swipe and the overview draw GNOME's own still copies of the background over the desktop, so the wallpaper jumped to the plain picture (other stars, other corona) mid-gesture. The extension now puts a live `Clutter.Clone` of each screen's layer over those backgrounds (zoomed into the overview's box like the picture, so the sun stays round), and while a switch or the overview shows, every screen runs, a covered one too. This replaces story 18's "stopped in the overview": the wallpaper is plainly visible there.

## 0073: Heroic games get app-menu entries; GameMode is asked for by process id
Heroic makes no shortcuts by default, so a running Epic game was a gear with no name in the dock: the login step and the shortcut watcher now write an entry per installed Epic game (from legendary's installed.json), started through Heroic, with the window's class and the .exe's icon (bitmap icons saved as PNG); Heroic's own shortcut gets the class instead when it made one. run-windows asks gamemoded for the game's process id instead of wrapping it in gamemoderun, whose preload followed the game into Steam's container and logged "dlopen failed" for every process.

## 0074: One Windows folder, at the screen's DPI and in the desktop's colours
Heroic had its own Windows folder and Steam one per game, all at 96 DPI and in Wine's blue XP-like theme (Proton draws window frames itself and has no switch to let GNOME draw them). Heroic now uses ~/Games/Windows like double-clicked programs (only Beslintu's earlier choice is changed; nothing could run there before it); Steam's per-game folders stay, since Steam makes, removes and versions them itself. `windows-prefs` writes the screen's DPI and a flat Yaru palette (dark or light as the desktop, red accent; Wine's theme off) into every folder's registry while nothing runs in it: at login, every 10 minutes, and before run-windows starts a program. The palette is set once per look, so the user's own colours stay.

## 0075: Brave gets WebGPU through its Vulkan flag
Brave on Linux has no WebGPU by default; the owner used `--enable-unsafe-webgpu`, which shows a warning bar on every start. Vulkan alone gives WebGPU (checked on AMD RDNA 2 and with the owner's Jellyfin), so the login script adds `enable-vulkan@1` to Brave's Local State once per user, while Brave is closed, leaving a Vulkan choice the user made. Skipped with NVIDIA's own driver until it is checked there.

## 0076: Proton draws through Wayland with Beslintu's fixed driver, pinned
At 125 % Windows programs were blurry: through Xwayland they are drawn at 200 % and shrunk. Proton's Wayland driver draws at the real scale but closed menus at once, ignored Alt+letter and drew grey text; Beslintu patches the driver (menu focus stays with its owner, Alt alone isn't AltGr), asks fontconfig for subpixel text and sets the DPI to the scale x 96 with Ubuntu Sans 9 pt window fonts. The patched driver only fits the Proton it was built from, so Proton is pinned to that tag (owner's choice over "newest, then X11 until rebuilt"); newer Proton arrives with a Beslintu release after a rebuild.

## 0077: Hidden app entries give Windows programs their dock icons
GNOME doesn't take window icons over Wayland (Mutter offers no xdg_toplevel_icon), so a Windows program without an app entry showed a gear. run-windows writes a hidden entry, with the program's icon and its file name as the window class, for every Windows program it finds, for Wine's own programs and for each program before it starts, and touches the applications folder, since GNOME doesn't notice new entries in a subfolder and keeps an open window's first match.

## 0078: A dev-disk top-bar item watches GE-Proton for rebuilds
With Proton pinned, someone has to notice when GE's releases matter. The watch ships in beslintu-portable, the dev disk's package (like the SSH card), instead of a loose tool, so it installs and updates like the rest. It uses GE's releases feed and git file lists, not GitHub's API, which this network refuses.

## 0079: R1 clicks, R2 right-clicks, and the shell moves the Ally's pointer
The Ally's user found the right stick's pointer hard to control and asked for R1 as the click and R2 as the right-click. The stick's squared curve went through a uinput mouse, which GNOME accelerates again, so speeds jumped; the helper now tells the handheld extension the speed and the shell's own virtual pointer moves at exactly that (900 points/s at a full push), stopping by itself if not told again within 0.6 s. Window switching moves to LB (next) and LT (previous); B still right-clicks.

## 0080: Ally profiles live in the helper's state and change as you tweak
The Ally's owner wanted to keep several Manual setups. Profiles hold Manual's limits, fan curve and boost in the helper's root-owned state (so the menu, the app and boot all agree), and any change while one is chosen goes into it, with no separate Save step; per-game profiles and GPU memory are left out (spec 027).

## 0081: Over a game, the Ally's buttons still reach the shell and a still pointer hides
In a fullscreen game GNOME's Quick Settings shortcut does nothing (the hidden top bar has no menu to open), the controller's buttons belong to the game, and a game drawing its own cursor left GNOME's pointer in a corner. The handheld extension shows the bar while Quick Settings is open, the back paddles (unused so far) open the app grid, and a pointer still for 2 s over a game is hidden until it moves.

## 0082: Disc images mount through udisks; misbehaving installers get a window
Old games come as `.iso` or `.bin/.cue`, and some installers (Smart Install Maker) cover the screen with a background that hid the dialog and took the keyboard. `open-disc` mounts images read-only through udisks (no password, Files ejects them) and copies only a raw `.cue` track to a cached `.iso`, deleted on eject, rather than adding CDEmu's kernel module. "Run in a window" uses Wine's virtual desktop in Wayland mode, which held a full-screen background and dialog inside one window in a test on manly-nvme, so text stays sharp and the window's close button ends the programs.

## 0083: A top-bar spinner, not a busy pointer, while a Windows program loads
Some Windows programs show nothing for minutes (an installer unpacking a 400 MB archive). GNOME's startup notification would stop after its own short timeout and can't follow a Wine window, so a small Shell extension shows a spinner until a window of the program's class appears; `run-windows` tells it which programs are starting through files in the runtime dir, which go when the program ends.

## 0084: Keep awake holds an idle inhibitor and starts off at each login
The owner wanted a quick way to keep a PC awake. The button asks GNOME's session manager for an idle inhibitor (the standard way, like Caffeine), not a suspend one, so the screen stays on and nothing suspends by itself, while suspending by hand and closing a lid still work. It isn't remembered across logins, so a laptop isn't left awake by mistake, and it keeps running on the lock screen so locking doesn't end it.

## 0085: Plain toggles as round icons; GSConnect called Devices
The system menu had grown to seven rows of tiles. The owner asked for small on/off icons with the name on hover, and for GSConnect to be called Devices. Only toggles without a menu arrow become icons, because the tiles with one (Wi-Fi, Bluetooth, Power Mode, Devices) show useful subtitles at a glance. An extension widens GNOME's grid to 8 columns rather than adding its own row, so GNOME's menus, ordering and keyboard navigation keep working, and it renames GSConnect's tile at runtime since GSConnect is Ubuntu's package.

## 0086: The living wallpaper measures its own cost and turns off where it is too heavy
On the owner's NUC (2-core i3, Iris Plus 655, 4K at 250 %) the wallpaper took about 32 % of a core and made the desktop sluggish. Rather than a list of weak chips or a core count, which miss how chip, screen size and scaling add up, it compares the Shell's CPU time running and paused once per login and turns off above 15 % of a core, unless the user picked a step on the new Wallpaper tile (Off / Normal / Fast), which always wins (spec 030).
