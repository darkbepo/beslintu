# 001: Update pipeline

Status: ready-for-agent
Blocked by: None
Milestone: M1
Goals: G1, G2

## Problem Statement

The portable NVMe install has been tuned by hand with one-off scripts
(`portable-optimize.sh`, `portable-fixes.sh`, `install-apps.sh`). Nothing tracks
what those scripts changed, and there is no way to get an improvement made on
the dev disk onto any other machine except running the scripts there by hand.
The owner wants an OS, Beslintu, where a good change made once shows up
everywhere as a normal system update.

## Solution

Beslintu's changes become Debian packages built from this repo, signed with a
Beslintu key kept on the PC, and published to an apt repo on GitHub Pages with
two channels (`resolute-testing`, `resolute-stable`). The dev disk is moved onto
these packages and the old scripts are deleted. From then on the loop is:
edit the repo, run one release command (build, container test, publish to
testing), see it arrive on the dev disk through Software Updater, and promote it
to stable with one command.

## User Stories

1. As the owner, I want all of Beslintu's system changes to live as files in this repo, so that nothing exists only on the dev disk.
2. As the owner, I want one command that builds every Beslintu package, so that I don't have to remember packaging steps.
3. As the owner, I want package versions to be dates (`2026.12.05.1`), so that I can tell at a glance how new a machine's Beslintu is.
4. As the owner, I want the build to bump the version and changelog by itself, so that every release is a real upgrade apt will pick up.
5. As the owner, I want each release tested in a fresh Ubuntu 26.04 container before it is published, so that a broken package never reaches any machine.
6. As the owner, I want the test to cover fresh install, upgrade from the previous published version, and removal, so that every path a machine can take is checked.
7. As the owner, I want a release to fail loudly and publish nothing when a test fails, so that testing only ever contains passing builds.
8. As the owner, I want releases signed with a Beslintu key that never leaves my PC, so that nobody else can push updates to my machines.
9. As the owner, I want instructions to back the key up off the dev disk, so that losing the disk doesn't strand every machine.
10. As the owner, I want the apt repo served from GitHub Pages of `darkbepo/beslintu`, so that hosting is free and needs no login on any machine.
11. As the owner, I want a `resolute-testing` channel for the dev disk, so that I try every change myself first.
12. As the owner, I want a `resolute-stable` channel for other machines, so that family only gets changes I've lived with.
13. As the owner, I want one promote command that copies the current testing versions to stable, so that releasing to everyone is a deliberate single step.
14. As the owner, I want a one-command bootstrap that adds the Beslintu repo and key to a plain Ubuntu 26.04 and installs Beslintu, so that new machines and the container test use the same path.
15. As the owner, I want the bootstrap to take the channel as an option (stable by default), so that the dev disk can be put on testing.
16. As a Beslintu machine, I want the Beslintu apt source and key installed by `beslintu-base` itself, so that key or URL changes also arrive as updates.
17. As a Beslintu user, I want Beslintu updates to show in Software Updater next to Ubuntu's, so that updating feels like any other system.
18. As a Beslintu user, I want `beslintu-base` to give apt short timeouts, so that a blocked repo on a school or hotel network doesn't hang updates.
19. As a Beslintu user, I want zram swap, the swappiness settings and a 200 MB journal cap from `beslintu-base`, so that every machine gets the same memory and disk-write behaviour.
20. As a Beslintu user, I want `beslintu-apps` to set up Brave's and AnyDesk's official apt repos and install them, so that they update with the system.
21. As a Beslintu user, I want Firefox removed and pinned away by `beslintu-apps`, and Brave made the default browser and dock entry, so that there's one browser.
22. As a Beslintu user, I want Discord and Parsec fetched from their vendors and kept up to date by a helper in `beslintu-apps`, because they can't be redistributed.
23. As a Beslintu user, I want the Discord/Parsec helper to fail quietly when offline or blocked and retry later, so that it never breaks an update.
24. As a Beslintu user, I want removing `beslintu-apps` to leave my browser and apps working, so that it's safe to opt out.
25. As the owner of a USB-disk install, I want `beslintu-portable` to keep the initramfs generic, so that the disk boots on any machine.
26. As the owner of a USB-disk install, I want `beslintu-portable` to provide the GRUB menu (visible, safe-graphics and Ventoy entries) computed at GRUB update time, so that it keeps working if partitions change.
27. As the owner of a USB-disk install, I want `beslintu-portable` to keep the removable-media EFI boot path in sync after shim/GRUB updates, so that any machine finds the disk without a BIOS entry.
28. As the owner of a USB-disk install, I want `beslintu-portable` to turn off hibernation and USB autosuspend and enable TRIM and the `none` I/O scheduler on known USB-NVMe bridges, so that the disk is safe and fast.
29. As the owner of an internal-disk install, I want none of the portable tweaks unless I install `beslintu-portable`, so that normal machines aren't affected.
30. As the owner, I want a `beslintu-desktop` metapackage (base + apps), so that a normal machine installs one name.
31. As the owner, I want the dev disk migrated onto the packages without prompts or lost settings, so that the files the old scripts wrote become package-owned.
32. As the owner, I want the old scripts deleted once their work is packaged (history kept in git), so that there's one source of truth.
33. As the owner, I want a test change I publish to testing to show up on the dev disk through Software Updater, so that I know the whole loop works.
34. As the owner, I want the release and promote commands to refuse to run with uncommitted changes, so that every published version matches a commit.

## Implementation Decisions

- **One source package, several binary packages.** A single `beslintu` Debian
  source (debhelper) builds `beslintu-base`, `beslintu-apps`,
  `beslintu-portable` and the `beslintu-desktop` metapackage, all `Architecture: all`.
  Config goes in as drop-in files (`*.d/` directories) wherever the system
  supports them, never by editing files that other packages own.
- **Dependencies.** `beslintu-desktop` Depends on base and apps. `beslintu-apps`
  Depends on base and Recommends `brave-browser` and `anydesk`. These are only
  installable once base's sources exist, so the bootstrap installs base first,
  runs `apt update`, then installs the rest. NVIDIA is never a dependency.
- **Portable GRUB entries.** The safe-graphics and Ventoy entries are a
  `/etc/grub.d` script that looks up partition UUIDs when GRUB is updated,
  rather than baking them in at install time. The package triggers initramfs and
  GRUB rebuilds on install, upgrade and removal.
- **fstab is not touched.** `noatime` stays as the dev disk already has it, and
  the old `/swap.img` priority edit is dropped (zram covers it). `--local-rtc`
  stays a per-machine manual choice.
- **Discord/Parsec helper.** A small script plus a systemd timer (daily, and
  shortly after boot). It asks each vendor's download URL for the latest
  version, compares it with what's installed and installs the new `.deb`. It
  exits 0 on any network failure.
- **Firefox and default browser.** The Firefox apt pin ships as a file. Snap
  removal happens once, in `beslintu-apps`' postinst. The default browser and
  dock favourites are set with a system dconf/gschema override, not per user.
- **Versioning.** The build writes `YYYY.MM.DD.N` into the changelog, where N
  counts releases that day. The base package ships a Beslintu version file
  (the full os-release rebrand is M3).
- **Repo tooling.** `reprepro` manages the apt repo (`dists/`, `pool/`) in a
  local checkout of the `gh-pages` branch. Promote is reprepro's copy from
  testing to stable. Publishing is a commit and push of `gh-pages`.
- **Signing.** An RSA 4096 GPG key with no expiry, because an expired key would
  silently stop updates on unattended family machines. The public key ships in
  `beslintu-base` as an apt keyring referenced by `signed-by`, and is also
  published on the Pages site for the bootstrap. The owner backs up the private
  key off the dev disk.
- **Commands.** Three scripts in the repo: `build` (packages into a local output
  dir), `release` (build → container test → publish to testing → push) and
  `promote` (testing → stable → push). Plus `bootstrap.sh`, served from the
  Pages site, taking `--channel testing|stable`.
- **Container test.** Podman runs the official `ubuntu:26.04` image. Network
  access to Ubuntu's archive is allowed; the Beslintu repo under test is a local
  directory mounted into the container. Steps that can't run in a container
  (initramfs, GRUB, udev, systemd timers) are detected and skipped by the
  maintainer scripts, but their files are still asserted.
- **New build dependencies** on the PC: `debhelper`, `reprepro`, `podman`. They
  get logged as a decision.
- **Dev-disk migration.** A one-off migration step backs up every file the old
  scripts wrote, then installs the packages with `--force-confnew`, so those
  files become package-owned without dpkg conffile prompts. The step is
  documented and run once by the owner with sudo.
- **GitHub.** Create the public `darkbepo/beslintu` repo, push `main`, and
  enable Pages from `gh-pages`. Pushing happens only during the build of this
  spec, with the owner's go-ahead at that point.

## Testing Decisions

- **One seam: the container acceptance test.** It drives the real bootstrap
  against a real (local) Beslintu repo in a fresh Ubuntu 26.04 container and
  checks only externally visible results. Implementation details are not
  tested.
  1. Fresh install with `bootstrap.sh --channel testing` must succeed
     non-interactively. After it, `beslintu-desktop` is installed, the
     Beslintu source and keyring are present, `apt update` verifies the
     signature, and the expected config files exist with the expected content.
     Brave and AnyDesk are installed and Firefox is pinned away.
  2. Upgrade: install the previously published version, then upgrade to the
     new one with no prompts. Config files must match the new version.
  3. `beslintu-portable` installs and removes cleanly. Its files are present,
     then gone after purge.
  4. Purging everything must leave no Beslintu files in `/etc`, and apt must
     still work.
  5. A tampered or unsigned repo must make `apt update` fail.
- `release` runs this test and refuses to publish on failure.
- **Manual acceptance on the dev disk** (once, at the end of M1): migrate, then
  check that the boot menu, zram, TRIM, hibernation-off and boot on a second
  machine all still work. Publish a trivial test change to testing and see it
  arrive through Software Updater.
- **Prior art:** none in this repo. The checks in `portable-fixes.sh` (driver
  presence in initramfs, signed NVIDIA module, `CanHibernate=na`) become the
  manual dev-disk checklist.

## Out of Scope

- Visible branding (os-release, GRUB, Plymouth, GDM, About page, wallpaper):
  M3. The wallpaper generators stay in the repo, untouched.
- Unattended installation of Beslintu stable and Ubuntu security updates, and
  setting up the first family machine: M2.
- The installer ISO: M4.
- NVIDIA, Ubuntu Pro and Livepatch: per machine.
- Drift check and the Ubuntu 28.04 upgrade: backlog.
- GitHub CI: none, because the key stays local.

## Further Notes

- The board reads this file. Tickets come next, under
  `docs/specs/001-update-pipeline/`.
- The commit identity for this repo is the owner's GitHub noreply address, set
  locally.

## Comments
