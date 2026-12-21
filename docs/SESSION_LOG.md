# Session log

Newest at the top.

## 2026-12-22: Wallpaper tile, and the wallpaper turns off on weak PCs
- By: Claude Code · manly-nvme
- Done: The owner's NUC felt sluggish: the living wallpaper cost it about 32-42 % of a core on a 2-core i3 with a 4K screen. Spec 030 adds a Wallpaper tile (Off / Normal / Fast) and a once-per-login cost check that turns it off above 15 % of a core unless the user picked a step (decision 0086). Checked on the NUC (42 %, turned off) and this laptop (about 3 %). The headless wallpaper test now expects 20 fps on mains and 12 on battery.
- Next: Released as 2026.12.22.1 to testing and stable. Once the NUC has it, delete the test copy in ~/.local/share/gnome-shell/extensions/living-wallpaper@beslintu.github.io on the NUC. Other NUC findings, not done: apparmor.service fails, boot waits 15.6 s in the loader and 14 s for network and splash, and the BIOS (0077, 2019) and dbx update are old.
- Blockers: None
- Spec status: 030 done
## 2026-12-21: Compact system menu; GSConnect called Devices
- By: Claude Code · cloud
- Done: New Quick Menu extension (decision 0085): toggles without a menu arrow are round icons in rows under the tiles, with their name on hover, and GSConnect's tile is called Devices. Headless `compact`, `awake`, `quick`, `volume` and the acceptance test (399) passed on manly-nvme. Released with Keep awake and promoted to stable.
- Next: Check that the real GSConnect tile says Devices after the update.
- Blockers: None
- Spec status: no spec (small change)

## 2026-12-21: Keep awake button
- By: Claude Code · cloud
- Done: A Keep awake button in the system menu keeps the screen on and the PC from sleeping by itself until switched off or logout, with a cup in the top bar while on (decision 0084). It survives Super+L. Acceptance checks and a headless scenario (`awake`) added; fixed the Volume boost acceptance check, which always passed.
- Next: Run `tests/headless-shell/run awake` and the acceptance test on the dev disk (this cloud session has no GNOME Shell), then release.
- Blockers: None
- Spec status: no spec (small change)

## 2026-12-17: Living wallpaper in swipes and the overview
- By: Claude Code · manly-nvme
- Done: A three-finger swipe (sideways or up) showed GNOME's plain picture instead of the moving wallpaper. Its swipe and overview backgrounds now carry a live copy of the layer, which keeps running there (decision 0072). Unit and headless wallpaper tests cover it.
- Next: Ship it with the next release, then try the swipes on the real desktop. The headless wallpaper scenario expects 12 fps (battery); on mains power it reads 20, so that check fails off battery.
- Blockers: None
- Spec status: 020 done (story 18 changed: the overview no longer stops it)

## 2026-12-17: Windows programs look like the desktop; one Windows folder
- By: Claude Code · manly-nvme
- Done: Windows programs now use flat Yaru colours (dark or light, red accent) instead of Wine's blue XP-like frame, and every Windows folder follows the screen's DPI (decision 0074). Heroic now uses ~/Games/Windows; Steam keeps its own folder per game. Heroic's Epic games get app-menu entries with their icon, and GameMode no longer floods game logs (0073). M4 is done: the owner has installed real PCs from the ISO. 2026.12.17.5 released to testing and stable, all tests passed.
- Next: The games check on the family PC with NVIDIA (010/05). Look at a Windows program's dialogs (Open, Save) in the dark colours.
- Blockers: needs the family PC.
- Spec status: 009 done; 010 in progress (ticket 05: laptop done, NVIDIA PC left).

## 2026-12-17: Games check on this laptop (M5)
- By: Claude Code · manly-nvme
- Done: Steam, Heroic and double-click each ran a free Windows game on this laptop (ticket 010/05). Fixed what the check found: Heroic had no Windows runner, Windows programs were half size on the scaled screen, Proton stayed under /usr until the next day, and running games showed as a gear in the dock (decisions 0069, 0070). Installers' desktop shortcuts now show on the desktop (0071). Released as 2026.12.17.4 (with the wallpaper fix) to testing and stable.
- Next: The same three games on the family PC with NVIDIA, then the portable-disk check (010/05). Backlog: Heroic games in the dock, 96 DPI in Steam and Heroic prefixes.
- Blockers: needs the family PC.
- Spec status: 010 in progress (ticket 05: laptop done, NVIDIA PC left); 019 in progress (Ally ticket with another session).

## 2026-12-17: Laptops update on battery; on-screen keyboard only for typing
- By: Claude Code · manly-nvme
- Done: The floating keyboard no longer opens on taps in lists or when scrolling text (decision 0067). The edits left from 2026-12-15 broke Brave and GNOME's search field; both fixed. Headless tests pass: lock, brave, keyboard, and the new osk-apps in GTK and Qt. Automatic updates now run on battery from 50 % and a skipped install is retried hourly (decision 0068); Ubuntu's mains-only rule had left this laptop two days behind. 2026.12.17.1 released to testing and promoted to stable, all tests passed.
- Next: Try the keyboard by touch in qBittorrent and Brave on the Ally; see a laptop update itself on battery. Then the games check (M5) on this laptop.
- Blockers: none.
- Spec status: 019 in progress (ticket 05, the Ally check, is with another session).

## 2026-12-17: Parsec client works on every Beslintu PC (spec 025)
- By: Claude Code · manly-nvme
- Done: New package beslintu-parsec (first amd64 package): a small library adds back avcodec_close, which Parsec's client needs and FFmpeg 8 removed, and a wrapper in place of /usr/bin/parsecd (diverted, Parsec's own program kept as parsecd.vendor) starts Parsec with it. beslintu-apps recommends it; older PCs get it once from vendor-apps. 2026.12.16.1 released and promoted to stable (372 PASS on both channels). Milestone M17 (remote play everywhere) added. Released from a clean worktree because another session's uncommitted on-screen keyboard changes (2026-12-15) are in the main folder; they were left untouched.
- Next: Check the X13 after it updates by itself (about 00:33 on 2026-12-18); decision and README for spec 025; then the hosting spec under M17 after parsec-host M2.
- Blockers: none.
- Spec status: 025 ticket 01 done, ticket 02 in progress (waiting for the X13 to update).

## 2026-12-14: Living wallpaper round 3b (smooth sun, rippling ring)
- By: Claude Code · manly-nvme
- Done: The sun draws 20 frames a second on power and 12 on battery (5 looked choppy). The corona's copies leave out the disc's ring, and the ring ripples just outside the disc, so the disc stays a perfect circle. The owner raised the power limit to 0.5 W: 20 fps on battery cost 0.8 W, 12 fps about 0.3-0.4 W. 2026.12.14.6 released to testing and installed on this PC; 2026.12.14.7 (with another session's desktop items) promoted to stable, all tests passed.
- Next: When home, update the friend's Ally to 2026.12.14.7 from stable (`ssh ally`), then spec 019 ticket 05 on the Ally.
- Blockers: Tailscale can't reach the Ally from the government network; it waits until the owner is home.
- Spec status: 020 done (round 3b in ticket 07's comments).

## 2026-12-14: Living wallpaper round 2 on stable (M15 done)
- By: Claude Code · manly-nvme
- Done: Spec 020 done. Ticket 09: the stars drift round the sun once in 3 hours, setting behind the hills and rising on the other side, so the sky never empties. Ticket 10: they react to the events (swirled by the black hole, lit by the nova's light, flaring after a shooting star, shimmering in a ship's wake). 2026.12.14.1 released and promoted to stable, with all container tests passed. On this laptop on battery it costs about 0.13 W. Round 3 after the owner saw too little: every star swirls at the same visible speed (about 3 px/s) and the corona turns faster and swells with each breath; 2026.12.14.2 released and promoted, all tests passed.
- Next: When home, update the friend's Ally to 2026.12.14.2 from stable (`ssh ally`), then spec 019 ticket 05 on the Ally. The desktop PC power check is still in BACKLOG.md.
- Blockers: Tailscale can't reach the Ally from the government network the owner is on; it waits until they are home.
- Spec status: 020 done (01-10).

## 2026-12-13: ROG Ally access, spec 019 touch-ready (01-04 done)
- By: Claude Code · manly-nvme
- Done: SSH and Tailscale to the friend's ROG Ally (`ssh ally`). Spec 019 and milestone M13 (now active) plus M14 written; tickets 01-04 done. 01: the floating keyboard opens on a touch tap, on the lock and login screens too, and survives sleep. 02: a Brave test. 03: small built-in screens start at 150 %. 04: the installer ISO has both, checked by touch in a VM. A tap on a field also brings the keyboard back after it was closed with its X.
- Next: Release once spec 020 (living wallpaper, on by default) is finished; the owner chose to wait for it. Then promote, so the Ally gets it, and do ticket 05 on the Ally. Then M14 specs.
- Blockers: The release waits for spec 020.
- Spec status: 019 in progress (01-04 done, 05 ready).

## 2026-12-13: Living wallpaper: prototype, spec 020, tickets 01-06
- By: Claude Code · manly-nvme
- Done: A throwaway browser prototype settled the look with the owner (swirling corona, stars twinkling in place, rare ship, shooting star, nova and Interstellar-like black hole); kept on the local branch `claude/wallpaper-prototype`. Spec 020 and tickets 01-07 written and approved, milestone M15 added. Ticket 01 done: the living wallpaper extension turns and breathes the corona on the eclipse wallpaper, on by default, with gjs and headless Shell tests; it also runs on the owner's own copy of the picture (recognised by a fingerprint). Ticket 02 done: it stops behind maximized or full-screen windows, in the overview, on the lock screen, on a blanked screen and on power saver, and runs at half speed on battery. Ticket 03 done: the picture's 300 brightest stars twinkle in place. Ticket 04 done: rare events about once a minute, so far the shooting star, with a debug hook. Ticket 05 done: the far-away ship and the nova. Ticket 06 done: the black hole, its star bending a small shader over a clone of GNOME's background.
- Next: Round 2 of the living wallpaper (owner picked "Middle" in the prototype): tickets 08 (livelier corona, events every ~25 s), 09 (drifting stars that set and rise) and 10 (stars react to events) done; next 07 again (measure, release, look, promote). 2026.12.13.3 is on testing, not stable.
- Blockers: None.
- Spec status: 020 in progress (01-06 done, 08-10 done, 07 ready).

## 2026-12-13: Feels familiar (M12 done), new ISO, Toolbench for friends
- By: Claude Code · manly-nvme
- Done: 2026.12.13.2 on testing and stable, all container tests passed. It brings Windows shortcuts (Super+E, Super+I, Super+Shift+S, Ctrl+Shift+Esc), Copy path / Open as administrator / Make picture smaller in Files, clipboard history on Super+V, and the wallpaper without a name. The ISO is rebuilt on it and live on beslintu.polisi.dk. Toolbench's friends page and code check run on the Mac mini (private repo, `web/`).
- Next: Add the DNS record toolbench → polisi.dk so Caddy gets its certificate, then make friends' codes with `web/friend-code add NAME` in USB-Diagnostics. When home, try the new shortcuts and Super+V on the desktop.
- Blockers: toolbench.polisi.dk has no DNS record yet (the owner adds it at the DNS host).
- Spec status: 017 and 018 done. 013 and 014 in-progress (waiting for the desktop check).

## 2026-12-13: Universal Edit on every PC (M11 done)
- By: Claude Code · manly-nvme
- Done: Universal Edit now installs on stable PCs too (2026.12.13.1, released and promoted; all container tests passed on both channels). Family PCs get it with their next daily update, if they have 4 GB free.
- Next: When home, check the desktop has Universal Edit and opens a photo, PDF and 3D file in it. Then clipboard history, shortcuts, Files actions and Toolbench, each with its own spec.
- Blockers: The desktop checks need the owner at home.
- Spec status: 016 done. 013 and 014 in-progress (waiting for the desktop check).

## 2026-12-13: Universal Edit opens your files, on testing (M11)
- By: Claude Code · manly-nvme
- Done: Universal Edit 1.2.2 is installed and kept current on testing PCs, and pictures, video, music, PDFs, text and 3D files open in it (2026.12.12.7). Tried one file of each kind and its Edit button; 3D was broken by the app's bundled C++ library; fixed in Universal Edit 1.2.3, which this laptop now runs.
- Next: Decide whether family PCs get it. After that clipboard history, shortcuts, Files actions and Toolbench, each with its own spec.
- Blockers: The desktop checks need the owner at home.
- Spec status: 016 done. 013 and 014 in-progress (waiting for the desktop check).

## 2026-12-12: Full app names in Show Apps
- By: Claude Code · manly-nvme
- Done: App names in Show Apps, its folders and search wrap onto more lines instead of ending in "…" (new `full-names` extension, on for everyone). Checked in a headless shell in English and Danish and on three screen sizes.
- Next: Every PC needs one log out and in after the update. Decide how to stop the dev disk dropping out. Repair Minimap's checkout. Desktop live check at home.
- Blockers: The desktop checks need the owner at home.
- Spec status: 015 done. 013 and 014 in-progress (waiting for the desktop check).

## 2026-12-12: Clearer names in Show Apps (M10)
- By: Claude Code · manly-nvme
- Done: Show Apps has names that say what apps do (English and Danish), a System Tools folder, and six apps hidden (spec 015). Old names still find them in search and file types open as before. Released as 2026.12.12.4 to testing and stable; this laptop updated. Qsynth hidden on this laptop only.
- Next: Other PCs get the names with their next update and the folder at the next login. Decide how to stop the dev disk dropping out. Repair Minimap's checkout. Desktop live check at home.
- Blockers: The desktop checks need the owner at home.
- Spec status: 015 done. 013 and 014 in-progress (waiting for the desktop check).

## 2026-12-12: New Document in Files
- By: Claude Code · manly-nvme
- Done: Right-click > New Document in Files offers an empty text, Word, Excel and PowerPoint file, for new and existing users (Danish names on a Danish system). Released as 2026.12.12.2 to testing and stable; this laptop updated, without a disk drop-out.
- Next: Other PCs get it with their next update, then one log out and in. Decide how to stop the dev disk dropping out. Repair Minimap's checkout. Desktop live check at home.
- Blockers: The desktop checks need the owner at home.
- Spec status: 013 and 014 in-progress (waiting for the desktop check).

## 2026-12-12: Dev disk dropped out during a release
- By: Claude Code · manly-nvme
- Done: Volume boost released as 2026.12.12.1 (testing and stable). The dev disk stopped saving at 20:18 and the laptop hung; afterwards the Beslintu repo had 18 empty git objects (refetched from GitHub, now clean). Minimap's checkout lost several files; good copies are in its agent worktree.
- Next: Decide how to stop the disk dropping out (UAS off for the JMicron bridge, or cable/port/heat). Repair Minimap's checkout. Update this laptop to 2026.12.12.1. Desktop live check at home.
- Blockers: The desktop checks need the owner at home.
- Spec status: 013 and 014 in-progress (waiting for the desktop check).

## 2026-12-12: Volume boost button, Updater and website fixes
- By: Claude Code · manly-nvme
- Done: A "Volume boost" button in the system menu (volume up to 150 %). The Updater's Details log stays inside its window (2026.12.11.5). beslintu.polisi.dk has the same back button as the other polisi.dk pages.
- Next: At home, update the desktop with the Beslintu Updater, log out and in, then live-check fans and lights and close 013/02, 03, 05, 014/03, M8 and M9.
- Blockers: The desktop checks need the owner at home.
- Spec status: 013 and 014 in-progress (waiting for the desktop check).

## 2026-12-11: Beslintu Updater (M9) released, new installer ISO
- By: Claude Code · manly-nvme
- Done: Spec 014 built: `update-now` (apt, install helper, snaps in one run) and the Beslintu Updater window, which replaces Software Updater in the app grid. Released as 2026.12.11.4 to testing and stable (container test: the published version updated to the new one in one run). This laptop updated. Installer ISO rebuilt with 2026.12.11.4, copied to the enclosure and sent to beslintu.polisi.dk.
- Next: At home, update the desktop with the Beslintu Updater (it also brings lights and fans), log out and in, then live-check fans and lights and close 013/02, 03, 05, 014/03, M8 and M9.
- Blockers: The desktop checks need the owner at home.
- Spec status: 014 in-progress (01, 02 done; 03 waits for the desktop update). 013 in-progress (02, 03, 05 wait for the desktop check).

## 2026-12-11: Lights and fans built (M8), overnight backlog items
- By: Claude Code · manly-nvme
- Done: Spec 013 tickets 01-05 built and committed (beslintu-hardware: CoolerControl, DDR4 RAM lighting, OpenRGB profile, Quiet/Balanced/Performance fan modes, Fans menu, opt-in case-fan driver); container test passed before the last merges. Also: Steam's xterm hidden from the menu, kdump-tools purged once, USB-disk warning at login, scripts/drift, version and last-update line on the status card.
- Next: Released as 2026.12.11.3 (testing and stable; this laptop updated). The owner updates the desktop at home; then live-check fans and lights there, tune the curves, and close tickets 013/02, 03, 05 and M8.
- Blockers: The desktop live check needs the owner at home.
- Spec status: 013 in-progress (tickets 01-05 built, not yet closed).

## 2026-12-10: SSH card rename, one row per machine; NVIDIA temperature
- By: Claude Code · manly-nvme
- Done: SSH card: Rename… in the right-click menu renames the SSH alias itself (Host and Match lines, backup kept), and each host's address is asked again every minute, so a machine with a home and a Tailscale address is one row using whichever answers (spec 005 addition). Status card: NVIDIA GPUs now show their temperature, and the power meter no longer breaks on a Danish system language (the desktop PC's Power row was missing because of it). Desktop PC: keyring popup gone after the owner typed the password once; its 10 s blue GRUB menu (os-prober finding Windows) turned off for that PC only, so it boots straight in (Windows via the firmware's boot menu key).
- Next: Owner logs out and in on the dev disk, tries Rename… on the SSH card, and checks the GPU temperature and Power row on the desktop PC once it has the update. Then spec 012 and M7 are done. Still open: 011 and 010/05 owner checks, 009/05, 005 and 007 owner checks.
- Blockers: None.
- Spec status: 005 in-progress (owner checks); 012 in-progress (owner's look); 011 done; 010 and 009 in-progress (owner checks).

## 2026-12-10: Power use on the status card released (M7, spec 012)
- By: Claude Code · manly-nvme
- Done: The status card on every Beslintu PC gets a Power row: the whole PC's watts (estimated from CPU and GPU sensors plus a fixed allowance, or the battery's measured figure on a laptop on battery) with the measured parts underneath. A small root service, beslintu-power, reads the sensors every 5 s (decision 0037). Released as 2026.12.10.5 and promoted to stable (the .4 try failed on a test-order problem, now fixed). Dev disk updated: power meter running, Proton GE-Proton11-17, LibreOffice, GSConnect, printer and scanner apps installed, battery care at 80 %. DNS records for www.beslintu and www.universell added at DNS.services, with Caddy redirects on the Mac mini. Mac mini idle power tuned. Open Parsec (separate project) now allows guests by default.
- Next: Owner logs out and in, then checks the Power row on the ThinkPad and the desktop PC, idle and under load; then spec 012 and M7 are done. Owner checks for 011 (printer, scanner, controllers, phone) and 010/05 (games). Still open: 009/05 (real PC install), 005 and 007 owner checks.
- Blockers: None.
- Spec status: 012 in-progress (released, waits for the owner's look); 011 done; 010 and 009 in-progress (owner checks).

## 2026-12-10: Everyday ready (M6, spec 011) on stable, new ISO on the site
- By: Claude Code · manly-nvme
- Done: Released 2026.12.10.1 (Proton fix) and 2026.12.10.3 (spec 011: printers and scanners, LibreOffice opening and saving Office files, free Office-compatible fonts, battery care, self-cleaning disks with NVMe health warnings, phone link with GSConnect and iPhone photo tools; controllers already worked) to testing and promoted .3 to stable, all ALL PASSED. Rebuilt the installer ISO (iso-check ALL PASSED) and put it on beslintu.polisi.dk; checksum checked live. Decisions 0033 to 0036. Deleted the old ISO and the VM test disk (16 GB freed).
- Next: Owner updates the dev disk (apt full-upgrade, then start beslintu-vendor-apps) and checks Proton, LibreOffice and battery care. Then the owner checks in tickets 011/01, 03, 05 and 06 and the game tests in 010/05. Still open: 009/05 (real PC install), 005 and 007 owner checks.
- Blockers: None.
- Spec status: 011 done (M6 done); 010 in-progress (05 waits for the owner); 009 in-progress (05 waits for the owner).

## 2026-12-09: Gaming package built (M5, spec 010 tickets 01 to 04)
- By: Claude Code · manly-nvme
- Done: New removable `beslintu-games`, recommended by `beslintu-desktop` and installed once by the vendor-apps helper (so existing machines get it): Steam from Valve's repo with i386, Heroic and umu-launcher from GitHub releases, one GE-Proton per machine, GameMode, the 32-bit NVIDIA libraries where the driver is, and `.exe`/`.msi` files opening with Proton by double-click, with installed games added to the app menu. Decisions 0030 to 0032. The container test passes (test key, fresh install path), and so does a new runner test.
- Next: Ticket 010/05: owner runs `scripts/release` (its upgrade-from-published test hasn't run yet), then plays a Steam game, an Epic/GOG game in Heroic and a double-clicked DRM-free installer on this laptop and the NVIDIA PC. No real game has run with Proton yet; the first one happens there. Still open: ticket 009/05 (real PC install), the 005 and 007 owner checks.
- Blockers: Release needs the owner (signing key). A real Proton test from here was blocked by the permission check.
- Spec status: 010 in-progress (01 to 04 done, 05 waits for release and the owner); 009 in-progress (05 waits for the owner).

## 2026-12-09: Download site with the installer ISO
- By: Claude Code · manly-nvme
- Done: beslintu.polisi.dk is now one simple page ("Get better. Get Beslintu.") with a download button for the installer ISO and its SHA-256; `scripts/site-deploy` publishes the newest ISO to the Mac mini and puts back the Caddy site block that had gone missing (decision 0029). Checked live: page, 6.5 GB ISO and checksum all match. The Mac mini is on Tailscale, reachable as `ssh macmini-ts`.
- Next: Owner installs a real family PC from the enclosure, choosing the PC's own drive (ticket 009/05); then M4 is done. Still open: 005 and 007 owner checks; promote 2026.12.09.3, rebuild the ISO and redeploy the site when wanted.
- Blockers: None.
- Spec status: 009 in-progress (01 to 04 done, 05 waits for the owner).

## 2026-12-09: Beslintu installer ISO (M4, tickets 01 to 04)
- By: Claude Code · manly-nvme
- Done: `scripts/build-iso` makes the Beslintu installer ISO from Ubuntu's (Secure Boot kept), with the family answer file, stable's base and look packages, the Beslintu boot menu, splash and live desktop; `tests/iso-check` passes. VM installs from it worked online and offline (offline: Beslintu login at once, apps after it goes online). Family installs moved from the Ventoy answer file to this ISO, which `build-iso` copies to the enclosure; checked booting the real enclosure in the VM. The Ventoy F6 default also started the disk's own Beslintu in the VM.
- Next: Owner picks how to install a real family PC (ticket 009/05): from the enclosure the installer pre-selects the enclosure's disk, so either a USB stick with the ISO or choosing the drive carefully. Then M4 is done.
- Blockers: None.
- Spec status: 009 in-progress (01 to 04 done, 05 waits for the owner).

## 2026-12-09: M3 done
- By: Claude Code · manly-nvme
- Done: The owner checked the install on the family PCs (instead of the VM) and says the boot splash looks good, so tickets 004/03 and 04, spec 004 and M3 are done. The branding checklist's only Ubuntu row is the installer, which belongs to M4.
- Next: Owner reboots the dev disk. Agree on M4 (installer ISO) with the owner. The encrypted-disk password prompt is in the backlog. Still open: 005 and 007 owner checks; promote 2026.12.09.3 when wanted.
- Blockers: None.
- Spec status: 004 done (M3 done); 005 and 007 in-progress.

## 2026-12-09: Login eclipse checked by the owner (spec 006 done)
- By: Claude Code · manly-nvme
- Done: The owner checked the dev disk login screen: the eclipse sits behind the picture and looks right. Spec 006 and its tickets are done. The container test now prints the real error when the keyring setup or updater dry-run checks fail (both failed for no clear reason on stable runs).
- Next: Nothing left for spec 006.
- Blockers: None.
- Spec status: 006 done.

## 2026-12-09: Last Ubuntu rows gone (spec 008)
- By: Claude Code · manly-nvme
- Done: The first-login welcome skips Ubuntu's Pro and Insights pages and shows the eclipse logo; Software Updater no longer opens by itself or offers a new Ubuntu release; the SSH message shows one Beslintu line instead of Ubuntu's links and Pro advert (decision 0026). Released to testing as 2026.12.09.3 (ALL PASSED), dev disk updated, owner checked the welcome with a test user. The branding checklist is down to the installer (M4).
- Next: Remove the test user (`sudo deluser --remove-home welcometest`) and reboot the dev disk (restart required). Promote 2026.12.09.3 when the owner wants it. M3 waits only for ticket 004/04's VM and dev disk splash checks.
- Blockers: None.
- Spec status: 008 done; 004 in-progress (VM checks); 006 and 007 in-progress (owner checks).

## 2026-12-09: TV colour service; 2026.12.09.1 on stable
- By: Claude Code · manly-nvme
- Done: Videos on the X13's Samsung TV showed colour bands because Intel sends limited range to TVs; full range fixed it and is saved there. beslintu-look now has a TV colour service (spec 007, decision 0025): on TVs that report they can take full range it switches at once; on others it asks once per TV and shows a test card. Released as 2026.12.09.1 together with the login eclipse (spec 006) and promoted to stable.
- Next: Owner checks: the login eclipse on the dev disk (006/03) and the TV colour check on the X13 (set its range to automatic first). Then docs/HANDOFF.md open work: desktop PC after its update, dev disk splash, VM checks.
- Blockers: None.
- Spec status: 006 in-progress (03 waits for the owner's look); 007 in-progress (owner's TV check open); 004 and 005 in-progress.

## 2026-12-08: Login eclipse drawn behind the avatar (spec 006)
- By: Claude Code · manly-nvme
- Done: The owner found the shifted login image (004/06) awful, so it is gone. A small login-screen extension now draws the eclipse exactly behind the password prompt's picture (within 0.1 px at four screen sizes), with no black showing and no eclipse on the user list; the name has a shadow. The sky and eclipse pictures are cut from the lock image by scripts/make-login-eclipse. If the extension doesn't load, the old login screen shows. Tickets 006/01 and 02 done; not released yet.
- Next: Ticket 006/03: release (owner types the gpg passphrase), update the dev disk, log out and check the eclipse behind the picture.
- Blockers: None.
- Spec status: 006 in-progress (01, 02 done; 03 release left); 004 in-progress (06 wontfix, replaced by 006).

## 2026-12-08: Login avatar in the eclipse
- By: Claude Code · manly-nvme
- Done: The login screen has its own copy of the eclipse image with the sun moved down, so the password prompt's avatar sits inside the eclipse's dark disc (ticket 004/06, decision 0023). Measured and checked at five screen sizes with a new headless greeter test (tests/headless-shell/greeter). Lock screen and wallpaper are unchanged. Not released yet.
- Next: Release (scripts/release), then log out on the dev disk and check the real login screen.
- Blockers: None.
- Spec status: 004 in-progress (06 done; 03 and 04 wait for the VM checks); 005 unchanged.

## 2026-12-08: SSH card hides hosts; x13 added
- By: Claude Code · manly-nvme
- Done: Right-clicking a host on the SSH card now opens a menu: copy "ssh <name>", hide it from the card, or edit ~/.ssh/config. Hidden hosts stay in the config and come back from the "N hidden" line at the bottom of the card. Tested with gjs and the headless shell test, released to testing as 2026.12.08.1. The ThinkPad X13 is in ~/.ssh/config as x13 (offline right now). A key for the desktop PC is ready (~/.ssh/desktop).
- Next: The owner runs the setup command on the desktop PC (SSH server, Tailscale, the key); then add Host desktop with its Tailscale IP and test `ssh desktop true`. Ask the owner whether the card menu works on the dev disk after the update and a re-login.
- Blockers: The desktop PC host waits for the owner to run the setup command there.
- Spec status: 005 in-progress (hiding done; owner check on the dev disk left); 004 in-progress.

## 2026-12-08: Apps stop asking for the keyring password
- By: Claude Code · manly-nvme
- Done: The desktop PC logs in automatically, so nothing unlocked the login keyring and apps kept asking for its password. beslintu-apps now has a login script (keyring-setup): where the keyring is still locked after login, it asks for the password once and then removes the keyring's own password (decision 0022). Machines with a password login are unchanged. It is tested against a real gnome-keyring (tests/keyring-setup, also in the container test). Released as 2026.12.07.7 together with the SSH card from spec 005, and promoted to stable.
- Next: Ask the owner whether the desktop PC showed the "Keyring" dialog once after its next update and login, and whether Brave and other apps have stopped asking. Then continue from docs/HANDOFF.md.
- Blockers: None.
- Spec status: no spec (small owner request); 004 and 005 in-progress, unchanged here.

## 2026-12-07: Beslintu branding, login screen, boot splash, quiet boot (spec 004)
- By: Claude Code · manly-nvme
- Done: The system is named Beslintu (About page, hostnamectl, console, lsb_release, boot menu) with the eclipse logo, while staying ubuntu inside. The login screen shows the eclipse and the logo; a Plymouth splash shows the pulsing eclipse; every machine boots without text, and the dev disk boots without the menu (Esc opens it; Windows on the host PC no longer forces it open). A floating on-screen keyboard (GJS OSK, vendored) opens from Show Apps or a panel button, and can be dragged by the grip bar along its top; on touch screens it also opens when a text field is tapped. Released as 2026.12.07.5. The owner confirmed the desktop PC ran a full day on its self-installed update (M2 done) and the dev disk boots with no menu or text; 2026.12.07.5 is promoted to stable. Handoff notes for the next session: docs/HANDOFF.md; headless shell test: tests/headless-shell/run.
- Next: Start with docs/HANDOFF.md. Ask the owner how the desktop PC looks after its next daily update and reboot, and whether the dev disk showed the eclipse splash and login screen. Then the VM checks (fresh plain and encrypted installs), BRANDING.md, and M3.
- Blockers: None.
- Spec status: 001, 002, 003 done (M1, M2 done); 004 in-progress (01, 02, 05 done; 03 and 04 wait for the VM checks; 2026.12.07.5 promoted to stable).

## 2026-12-06: Desktop status card, M1 done, beslintu.polisi.dk
- By: Claude Code · manly-nvme
- Done: beslintu-look (dark red theme, Dash to Panel, wallpaper) shipped, plus the new status card: free disk space and CPU/GPU temperature on the desktop, top left (spec 003 done). 2026.12.06.7 is on testing and stable. M1 is done: the dev disk now also runs on the laptop. The desktop PC was installed from beslintu-main as the first client. Placeholder site live at https://beslintu.polisi.dk (Mac mini, Caddy; DNS CNAME at dns.services).
- Next: By 2026-12-07 23:10, check that the desktop PC runs 2026.12.06.7 and shows the card with no clicks, then mark M2 done (spec 002 ticket 04). Then M3: branding (os-release, GRUB, Plymouth, GDM, Settings › About).
- Blockers: None.
- Spec status: 001 done; 002 in-progress (ticket 04: 24-hour test running); 003 done.

## 2026-12-06: Automatic updates and Ventoy install menu (spec 002 tickets 01-03)
- By: Claude Code · manly-nvme
- Done: beslintu-base turns on daily automatic updates (Beslintu, Ubuntu updates, Brave, AnyDesk; no automatic restart). The enclosure's Ventoy menu offers family-machine and dev-disk answer files next to plain Ubuntu, and the family entry passed VM installs both online and offline. The bootstrap now refreshes Ubuntu's lists first. 2026.12.06.3 is on testing and stable; the dev disk updates itself.
- Next: Ticket 04: install the reserve laptop from the Ventoy family entry (choose the laptop's internal drive, not the enclosure), then release and promote a small visible change and check it arrives within 24 hours. Also boot the dev disk on the laptop to finish M1.
- Blockers: None.
- Spec status: 001 in-progress (ticket 06 waits for the second-machine boot); 002 in-progress, tickets 01-03 done, 04 ready.

## 2026-12-06: beslintu-portable; dev disk now runs Beslintu (tickets 05, 06)
- By: Claude Code · manly-nvme
- Done: beslintu-portable released. The dev disk is migrated onto the packages (testing channel), passes its post-reboot checks, and received 2026.12.05.7 through Software Updater. Bootstrap can now run on a machine that already has Beslintu. Old setup scripts deleted; README describes the release loop. 2026.12.05.7 promoted to stable; the live stable test passes.
- Next: Boot the dev disk on a second machine, then close ticket 06 and mark M1 done. Then M2, possibly starting with the Ventoy auto-install.
- Blockers: None.
- Spec status: 001 in-progress; tickets 01-05 done, 06 in-progress (second-machine boot left).

## 2026-12-05: beslintu-apps and beslintu-desktop (ticket 04)
- By: Claude Code · manly-nvme
- Done: beslintu-apps (Brave and AnyDesk repos, the vendor-apps helper and timer for Discord and Parsec, Firefox pinned away, Brave as default browser and in the dock) and the beslintu-desktop metapackage. 2026.12.05.4 is in testing and passes the live test.
- Next: Owner to choose how installing from the Ventoy partition should work (Ubuntu ISO plus bootstrap, or a Ventoy auto-install). Then ticket 05 (beslintu-portable). Stable is still on 2026.12.05.2; promote when ready.
- Blockers: None.
- Spec status: 001 in-progress; tickets 01-04 done, 05-06 ready-for-agent.

## 2026-12-05: beslintu-base system settings (ticket 03)
- By: Claude Code · manly-nvme
- Done: beslintu-base now ships apt timeouts, zram, sysctl and journal settings, and recommends firmware and drivers for Intel, AMD and NVIDIA (open driver). The container test now also checks upgrading from the published version. 2026.12.05.3 is in testing and the live test passes.
- Next: Ticket 04, beslintu-apps and the beslintu-desktop metapackage. Promote 2026.12.05.3 to stable when ready.
- Blockers: None.
- Spec status: 001 in-progress; tickets 01-03 done, 04-06 ready-for-agent.

## 2026-12-05: Apt repo live on GitHub Pages (ticket 02)
- By: Claude Code · manly-nvme
- Done: Public repo darkbepo/beslintu pushed, apt repo served from gh-pages at darkbepo.github.io/beslintu. Release now publishes and pushes; new promote command. 2026.12.05.2 is in both testing and stable, and the live container test passes on both.
- Next: Ticket 03, base system tweaks and hardware packages.
- Blockers: None.
- Spec status: 001 in-progress; tickets 01-02 done, 03-06 ready-for-agent.

## 2026-12-05: Signed update pipeline works locally (ticket 01)
- By: Claude Code · manly-nvme
- Done: Build tools installed, signing key created and backed up to a dedicated USB stick. `beslintu-base`, build/repo/release scripts, `bootstrap.sh` and the container test are in place. Release 2026.12.05.2 passed all checks and is in the local testing channel. Internal disk made the default target (decision 0007).
- Next: Ticket 02, publishing to GitHub Pages. It needs the owner's go-ahead to create the public repo and push.
- Blockers: None.
- Spec status: 001 in-progress; ticket 01 done, 02-06 ready-for-agent.

## 2026-12-05: Beslintu plan, spec and M1 tickets
- By: Claude Code · manly-nvme
- Done: Turned ubuntu-setup into the git repo `beslintu` (local only, no remote yet). Agreed the plan: a rebranded package layer on Ubuntu 26.04 LTS with a signed apt repo on GitHub Pages, testing and stable channels. Wrote goals, milestones, design, decisions 0003-0006, spec 001 and six M1 tickets.
- Next: Ticket 01, the signed repo tracer. It starts with the owner installing debhelper, reprepro and podman with sudo.
- Blockers: None.
- Spec status: 001 ready-for-agent; tickets 01-06 ready-for-agent.

