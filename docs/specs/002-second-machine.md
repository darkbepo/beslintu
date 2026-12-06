# 002: Second machine

Status: ready-for-agent
Blocked by: None
Milestone: M2
Goals: G1, G2, G4

## Problem Statement

Beslintu updates reach a machine only when someone opens Software Updater and
clicks Install. Family members and spare machines won't do that, so a change
promoted to stable can sit unused for weeks, and Ubuntu's own bug fixes pile up
the same way. Setting up a new machine also still means installing Ubuntu and
then typing the bootstrap command, and it fails silently into plain Ubuntu if
the network is down at that moment. The owner wants clients (the desktop PC,
laptops, family machines) that are installed from the Ventoy partition on the
dev-disk enclosure, come up as Beslintu, and from then on keep themselves
current from GitHub Pages without anyone touching them. The enclosure stays
the only place where changes are made and signed.

## Solution

`beslintu-base` turns on fully automatic updates: Beslintu from the machine's
channel, Ubuntu security and bug-fix updates, and Brave and AnyDesk from their
vendors, installed daily in the background, never with an automatic restart.
The Ventoy partition gains a small menu for the Ubuntu 26.04 ISO: "Beslintu
(family machine)", "Beslintu dev disk" and "Plain Ubuntu". The Beslintu entries
feed the Ubuntu installer an answer file: the installer still asks for
language, keyboard, the target disk and the user account, and does everything
else itself, ending with Beslintu set up. If the machine is offline then, it
finishes the setup by itself at a later boot. The first real client is the
owner's reserve laptop: installed from the enclosure, it must receive a change
promoted to stable within 24 hours with no clicks.

## User Stories

1. As a Beslintu client, I want Beslintu updates from my channel installed automatically every day, so that the owner's promoted changes reach me without anyone clicking.
2. As a Beslintu client, I want Ubuntu's security updates installed automatically, so that I stay safe unattended.
3. As a Beslintu client, I want Ubuntu's bug-fix (resolute-updates) updates installed automatically, so that I don't fall behind on fixes nobody installs by hand.
4. As a Beslintu client, I want Brave and AnyDesk updated automatically from their vendors, so that the browser and remote access get security fixes promptly.
5. As a family member, I want my computer never to restart by itself, so that I never lose open work.
6. As a family member, I want the usual "restart required" notice when an update needs one, so that kernel and driver updates apply at my next normal restart.
7. As the owner, I want the dev disk on testing to update itself the same way, so that I'm always the first to live with a change.
8. As the owner, I want the automatic-update settings to arrive as part of `beslintu-base`, so that changing them later is just another Beslintu update.
9. As the owner, I want removing `beslintu-base` to return a machine to Ubuntu's default update behaviour, so that opting out is clean.
10. As the owner, I want updates that need a package removal (like Ubuntu's NVIDIA driver moves) not to block everything else, so that clients keep getting the rest of their updates.
11. As the owner, I want to pick "Beslintu (family machine)" from the Ventoy menu when booting the Ubuntu ISO, so that a new client is installed as Beslintu in one go.
12. As the owner, I want a "Beslintu dev disk" entry that installs on the testing channel with `beslintu-portable`, so that I can rebuild a dev disk the same way.
13. As the owner, I want a "Plain Ubuntu" entry that runs the normal installer, so that I can still install stock Ubuntu.
14. As the owner, I want the installer to still ask me which disk to install to, so that the enclosure or a disk with data is never wiped by surprise.
15. As the owner, I want the disk list to show each disk's model and size, so that I can tell the new internal disk from the enclosure.
16. As the owner, I want the installer to still ask for language, keyboard, user name and password, so that each machine is set up for the person who uses it.
17. As the owner, I want everything else (timezone, software selection, Beslintu setup) done without questions, so that an install takes minimal attention.
18. As the owner, I want recommended third-party drivers (such as NVIDIA's) installed by the installer, so that NVIDIA machines work after the first boot.
19. As the owner, I want an install without internet to become Beslintu by itself at a later boot once online, so that a client never silently stays plain Ubuntu.
20. As the owner, I want that first-boot step to remove itself once Beslintu is set up, so that it leaves nothing behind.
21. As the owner, I want the Ventoy answer files and menu kept in this repo, so that they are versioned like everything else.
22. As the owner, I want one command that copies them onto the Ventoy partition, so that updating the installer menu is trivial.
23. As the owner, I want that command never to modify the Ubuntu ISO or other files on the Ventoy partition, so that the partition stays usable for other ISOs.
24. As the owner, I want the answer file tried in a virtual machine on my PC before a real machine, so that a mistake costs nothing.
25. As the owner, I want the release test to check the automatic-update settings, so that a broken setting never reaches stable.
26. As the owner, I want the release test to show that the updater would install a newer Beslintu version, so that I know the setting actually works.
27. As the owner, I want to install the reserve laptop from the enclosure and see a promoted change arrive on it within 24 hours without clicks, so that I know G1 holds for real.
28. As the owner, I want to check a client's Beslintu version over AnyDesk or at the machine, so that I can confirm an update without extra tooling.

## Implementation Decisions

- **Automatic updates ship in `beslintu-base`** as an unattended-upgrades
  drop-in. It adds these allowed origins on top of Ubuntu's defaults (release
  and security): Ubuntu's `resolute-updates`; Beslintu (`Origin: Beslintu`,
  matching whichever channel the machine's source points at, so the dev disk
  gets testing and clients get stable); Brave (`Origin: Brave Software`) and
  AnyDesk (`Origin: philandro Software GmbH`). Automatic reboot stays off.
  Removing the package removes the drop-in, so the machine falls back to
  Ubuntu's default (security only).
- **Daily schedule.** Ubuntu's own daily list refresh and unattended-upgrade
  timers are used as they are; `beslintu-base` makes sure both periodic
  settings are on. With a randomised daily run, an online machine gets a
  promoted change within 24 hours (G1).
- **Removals.** unattended-upgrades never removes packages, so an Ubuntu driver
  move (like NVIDIA 615 → 620) is held back on its own while everything else
  installs. Those are finished by hand with Software Updater's "Partial
  Upgrade" until a later milestone decides otherwise.
- **Ventoy auto-install.** Ventoy's auto-install plugin maps the Ubuntu 26.04.1
  desktop ISO to two answer files (family machine, dev disk) and offers the
  stock installer as the third choice. The answer files use the Ubuntu
  installer's autoinstall format with interactive sections for locale,
  keyboard, storage and identity; everything else is set: timezone from
  geolocation, the default software selection, third-party drivers on, and a
  late command that runs the Beslintu bootstrap inside the new system with the
  right channel (stable for family, testing plus `beslintu-portable` for the
  dev disk).
- **Offline install.** The late command also installs a one-shot first-boot
  service in the new system. If the bootstrap failed during installation
  (typically no network), the service retries it at each boot once the network
  is online, and removes itself after it succeeds. If the bootstrap succeeded
  during installation, the service removes itself on first boot.
- **Repo layout.** The answer files, the first-boot service and Ventoy's plugin
  config live in a new top-level folder for Ventoy. A new `ventoy-setup`
  script finds the mounted Ventoy partition by its label, copies those files
  into Ventoy's own config folders, merges the auto-install mapping into the
  Ventoy config without dropping other settings, and never touches ISOs.
- **Bootstrap reuse.** The answer files fetch and run the published
  `bootstrap.sh`, the same path as a manual install and the container test, so
  there is one install path to keep working.
- **Spec 001 rules still apply**: no secrets in packages or answer files (user
  passwords are typed in the installer, never stored), NVIDIA stays a
  per-machine installer/driver matter, internal disk is the default.

## Testing Decisions

- **Container acceptance test (existing seam).** It gains checks for the
  automatic-update drop-in: allowed origins include Beslintu, Ubuntu updates,
  Brave and AnyDesk, automatic reboot is off, and the periodic settings are on.
  It also installs the previous published version, makes the candidate visible
  and runs unattended-upgrades in dry-run mode, which must list the newer
  Beslintu packages. Purge must remove the drop-in.
- **Answer-file checks in the container test.** The answer files are parsed as
  YAML and checked for the interactive sections, the channel each one passes
  to the bootstrap, and the absence of any stored password.
- **Virtual-machine install (manual, once).** Before the reserve laptop, the
  family entry is run in a QEMU virtual machine on the dev PC with the real
  Ubuntu ISO and a blank virtual disk, booted through Ventoy's answer file
  (or the same file passed to the installer directly if Ventoy can't run in
  the VM). Pass: the VM boots into Beslintu stable with `beslintu-desktop` and
  the automatic-update drop-in. A second run with the VM's network cut during
  installation must end up Beslintu after a later online boot.
- **Real-machine acceptance (manual, ends M2).** Install the reserve laptop
  from the enclosure with the family entry, then release and promote a small
  visible change from the dev disk. Without opening Software Updater, the
  laptop must have it installed within 24 hours.
- **Prior art:** `tests/acceptance.sh` (container seam) and the manual dev-disk
  checklist in ticket 06 of spec 001.

## Out of Scope

- A Beslintu installer ISO and offline installs of Beslintu packages: M4.
- Branding the installer or the installed system: M3.
- Status reporting from clients (version, last update): backlog.
- Automatic reboots and automatic removals during updates.
- NVIDIA beyond the installer's recommended-drivers option; Ubuntu Pro and
  Livepatch.
- Upgrading clients to Ubuntu 28.04: backlog.

## Further Notes

- The dev-disk enclosure is attached to the home desktop PC, which also serves
  as a TV-app test machine. It stays the only place where releases are built,
  signed and promoted. Clients only need internet: they collect updates from
  GitHub Pages, never from the enclosure.
- The first client is the owner's reserve laptop; its internal disk may be
  wiped. M1's remaining check (booting the dev disk on a second machine) can be
  done on that laptop the same day.

## Comments
