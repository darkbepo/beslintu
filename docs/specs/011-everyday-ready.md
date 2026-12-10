# 011: Everyday things just work

Status: in-progress
Blocked by: None
Milestone: M6
Goals: G6, G4, G1, G2

## Problem Statement
A family PC should be ready for everything a household does, without anyone
setting it up: print and scan on whatever printer is at hand, open and send
Word and Excel files, play with any controller, move photos and files to and
from phones, and keep going for years without the disk filling up or the
laptop battery wearing out. On Beslintu today, LibreOffice isn't installed,
there is no scanning app, some common printer drivers are missing, laptops
charge to 100% all the time, old files and caches pile up, and phones only
connect by cable.

## Solution
Each piece comes as Beslintu defaults on every family install (and arrives
on existing machines with a normal update):

- **Printers and scanners:** network and USB printers and scanners are found
  by themselves (Ubuntu already does this for driverless ones); Beslintu adds
  the drivers for the common brands that still need one (Epson, Canon and
  older printers through Gutenprint, HP, Brother, Samsung) and the Document
  Scanner app.
- **Office files:** LibreOffice (Writer, Calc, Impress) is installed, saves
  as Word, Excel and PowerPoint files by default (`.docx`, `.xlsx`,
  `.pptx`), and has free fonts that are the same size as Microsoft's
  (Calibri, Cambria, Arial, Times New Roman, Courier New), so documents keep
  their layout.
- **Battery care:** laptops that support it stop charging at 80%. The family
  can switch to full charge in Settings > Power (GNOME's own switch), and
  that choice stays.
- **Self-cleaning disks:** old trash and temporary files go after 30 days;
  apt's download cache is cleaned; when the system disk runs low Beslintu
  clears caches and logs by itself before anything breaks, and warns in plain
  words if that isn't enough. A failing disk is reported (Ubuntu's own disk
  health warning, checked to work).
- **Game controllers:** PlayStation (DualShock 4, DualSense), Xbox (wired,
  Bluetooth), Nintendo (Switch Pro, Joy-Con) and common third-party
  controllers (8BitDo and other Xbox- or Switch-compatible ones) work in
  Steam, Heroic and double-clicked games, wired and over Bluetooth.
- **Phone link:** GSConnect (KDE Connect for GNOME) is on by default. With the
  free KDE Connect app on the phone: Android gets files, photos,
  notifications, clipboard and texts; iPhone gets files and clipboard.
  iPhone photos also import by cable.
- **Then:** release, promote to stable as soon as the tests pass (owner's
  choice), rebuild the installer ISO and publish it on beslintu.polisi.dk.

## User Stories
1. As a family member, I want my printer to show up by itself, so that I can print without installing anything.
2. As a family member with an Epson, Canon, HP, Brother or Samsung printer, I want it to print properly, so that I don't need the maker's website.
3. As a family member, I want to scan a page with an app that's already there, so that I can send a scanned document.
4. As a family member, I want to open a Word, Excel or PowerPoint file I was sent, so that I can read and edit it.
5. As a family member, I want what I save to be a Word, Excel or PowerPoint file, so that people on Windows and Macs can open it.
6. As a family member, I want documents to keep their layout, so that a school or work document doesn't jump around.
7. As a family member with a laptop, I want the battery to last for years, so that the laptop doesn't need a new one.
8. As a family member, I want to charge to 100% before a trip, so that I get the full battery when I need it.
9. As a family member, I want the PC to keep enough free space by itself, so that it never stops working because the disk is full.
10. As a family member, I want a plain warning when the disk is really full, so that I know to delete something.
11. As a family member, I want to be told when the disk is failing, so that I can save my files in time.
12. As a family member, I want my PlayStation, Xbox or Nintendo controller to work wired and over Bluetooth, so that I can play without setup.
13. As a family member, I want a cheap third-party controller to work, so that any controller in the house can be used.
14. As a family member with an Android phone, I want to send photos and files between phone and PC without a cable, so that sharing is easy.
15. As a family member with an Android phone, I want phone notifications and texts on the PC, so that I don't miss them while working.
16. As a family member with an iPhone, I want to send files to the PC and copy photos off by cable, so that my pictures end up on the PC.
17. As the owner, I want all of this on existing machines through a normal update, so that I don't visit each PC (G1).
18. As the owner, I want new machines from the ISO to have it from the first login, so that set-up stays one step (G4).
19. As the owner, I want none of it to break an update or a boot, so that updates stay safe (G2).
20. As the owner, I want every default to be one the family can change, so that Beslintu doesn't fight their choices.

## Implementation Decisions
- **Where each piece lives:** printer and scanner drivers, battery care and
  the disk cleaner in `beslintu-base` (every machine, also servers without a
  desktop where it makes sense: the drivers and the app are Recommends);
  LibreOffice, fonts, its defaults and GSConnect in `beslintu-apps`; the
  controller pieces in `beslintu-games`.
- **Printers:** Ubuntu already ships CUPS, driverless printing (IPP
  Everywhere, AirPrint), `ipp-usb`, `sane-airscan`, HPLIP, brlaser, splix and
  foo2zjs. Beslintu adds Recommends for `printer-driver-escpr` (Epson),
  `printer-driver-gutenprint` (Canon and many older printers) and
  `simple-scan` (Document Scanner). No printer settings are changed.
- **Office:** Recommends `libreoffice-writer`, `-calc`, `-impress`, `-gtk3`
  and the language packs of the machine's language; `fonts-crosextra-carlito`,
  `fonts-crosextra-caladea`, `fonts-liberation2`. Microsoft's own core fonts
  (`ttf-mscorefonts-installer`) need Microsoft's licence accepted on each
  machine and download from SourceForge, so they are not used. The save
  formats are set as LibreOffice system defaults (a registry file in
  `/etc/libreoffice/registry/`), which a user's own choice overrides;
  LibreOffice's "Keep current format" question is turned off.
- **Battery care:** a once-per-battery step (root, at boot) turns on UPower's
  charge threshold (`EnableChargeThreshold`) on batteries where UPower
  reports `ChargeThresholdSupported`. UPower keeps the setting, and GNOME's
  Settings > Power switch changes the same thing, so a user who turns it off
  isn't overridden. Thresholds are UPower's (stop at 80% on this ThinkPad).
- **Disk cleaning:** GNOME defaults (schema override): remove trash and
  temporary files older than 30 days. apt: `APT::Periodic::AutocleanInterval`
  7 days. A daily root timer, when the root file system has less than 10% or
  less than 5 GB free: `apt-get clean`, journal vacuum to 100 MB, old crash
  reports, unused snap revisions, the helper's download cache; then, if still
  under 5% and under 10 GB (so big disks don't warn with plenty left), one
  plain notification to logged-in users. Users' own files are
  never deleted by it. Old kernels are already removed by
  unattended-upgrades (checked).
- **Disk health:** GNOME's disk-health warning (gnome-disk-utility's
  notifier) only reads SATA SMART, so it misses NVMe disks like this
  laptop's. The daily disk check reads udisks' NVMe critical warnings (not
  temperature, which comes and goes) and notifies the users; no new
  dependency (smartmontools isn't needed).
- **Controllers:** Linux already drives these (hid-playstation, xpad,
  hid-microsoft, hid-nintendo); Steam's udev rules (from `steam-launcher`,
  which `beslintu-games` installs) give games access to the raw devices, also
  outside Steam. The ticket checks each controller family, wired and
  Bluetooth, and closes the gaps it finds (for example udev rules for
  third-party controllers, Bluetooth settings). Xbox's USB wireless dongle
  needs an out-of-tree driver that breaks with Secure Boot: out of scope.
- **Phone link:** Recommends `gnome-shell-extension-gsconnect`, turned on by
  the look login script once per user (like the status card), and
  `libimobiledevice-utils`, `ifuse` for iPhone photos by cable. Ubuntu has no
  firewall on by default, so nothing to open.
- **Release and ISO:** `scripts/release`, then `scripts/promote` once it's
  ALL PASSED (owner's choice: no wait for real-PC checks), then
  `scripts/build-iso` and `scripts/site-deploy`. The promote includes
  everything on testing, `beslintu-games` too.
- Design and decisions: DESIGN.md and DECISIONS.md get each piece in the
  commit that builds it.

## Testing Decisions
- Test what a machine shows, in the existing container test
  (`tests/acceptance.sh`): packages recommended and in the archive, the
  LibreOffice defaults read back through LibreOffice's own configuration
  (headless), GNOME defaults compiled and read back (as for the look), the
  battery step against a fake UPower on the system bus (supported and
  unsupported battery, once only, a user's "off" kept), the disk cleaner
  against a small full file system (cleans, never touches home folders,
  warns only when still full), GSConnect turned on once per user.
- Controllers and phones can't be tested in a container: a written checklist
  in ticket 05 and 06 for the owner (each controller wired and Bluetooth in
  Steam and in a double-clicked game; an Android and an iPhone pairing).
- Real checks the owner can do in minutes: print and scan on a home printer,
  open and save a `.docx`, see the battery stop at 80%.

## Out of Scope
- Backups (the owner's choice for now) and the move to Ubuntu 28.04 (not
  released until 2028).
- Microsoft's own fonts; Canon's and Epson's closed-source drivers outside
  Ubuntu's archive.
- Xbox wireless USB dongle (needs an out-of-tree driver that breaks with
  Secure Boot).
- Android screen mirroring or calls on the PC.

## Further Notes
- Most printer and scanner pieces are already in Ubuntu: this spec fills the
  gaps and checks the rest.
- The GNOME Settings battery switch is GNOME's own; Beslintu only sets the
  default once per battery.
