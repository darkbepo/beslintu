# 008: The last three Ubuntu rows: welcome, Software Updater, SSH message

Status: done
Blocked by: None
Milestone: M3
Goals: G3, G2

## Problem Statement
M3 is done when the branding checklist (`docs/BRANDING.md`) has no row still
saying Ubuntu, apart from the installer (M4). Three rows remain:

- **First-login welcome** (gnome-initial-setup, shown once to each user):
  the title already says "Welcome to Beslintu" (it reads os-release), but the
  big picture is Ubuntu's mascot, and two pages advertise Ubuntu: "Ubuntu
  Pro" and "Ubuntu Insights" (sending usage data to Canonical).
- **Software Updater**: Beslintu installs updates by itself every day, yet
  Ubuntu's Software Updater still opens its own windows now and then (Ubuntu
  wording), and would offer the next Ubuntu release, which Beslintu's apt
  suites don't support yet (backlog: the 28.04 upgrade path).
- **SSH login message**: under the Beslintu header come Ubuntu's links
  (docs.ubuntu.com, Landscape, ubuntu.com/pro) and an "Ubuntu Pro" ESM
  advert. (Ubuntu's news feed is already off on 26.04: it reads
  `/etc/default/motd-news`, which no longer exists.)

## Solution
Agreed with the owner on 2026-12-09. All in `beslintu-base`, which already
holds the system's name; every Ubuntu file it replaces is moved aside with
`dpkg-divert --rename` (as for os-release today), so Ubuntu's
updates keep landing in the moved copy and removing the package puts
Ubuntu's files back.

1. **Welcome**: keep it (language, accounts, privacy and so on).
   - Skip the two Ubuntu pages with `/etc/gnome-initial-setup/vendor.conf`
     (`[pages] skip=ubuntu_pro;ubuntu_insights`). No package owns that path,
     so it's a plain file, no diversion.
   - The mascot is built into the program as an icon named
     `ubuntu-mascot-light` / `ubuntu-mascot-dark`. Beslintu ships icons with
     those names (the eclipse logo, light and dark) in
     `/usr/share/icons/hicolor/scalable/actions/`, which GTK looks at before
     the program's own built-in copy. If the real welcome still shows the
     mascot, the fallback is the same files in the Yaru theme folder
     (searched before hicolor); if neither works, stop and ask.
   - The "View release notes" link stays: it opens Ubuntu's notes for the
     Ubuntu base underneath, which is true (row part marked n/a).
2. **Software Updater**: stays installed and can be opened by hand.
   - No automatic windows: a settings override lengthens update-notifier's
     auto-launch interval so it never opens Software Updater by itself, and
     turns off its Ubuntu Pro notices. update-notifier itself keeps running,
     because its "restart required" notice is the one Beslintu relies on
     (`52beslintu-unattended-upgrades` never reboots by itself).
   - No release offer: `/etc/update-manager/release-upgrades` is diverted and
     replaced with `Prompt=never`. The 28.04 upgrade work (backlog) changes
     this when Beslintu supports the new release.
   - Its row becomes n/a: an Ubuntu app opened on purpose, like other
     `ubuntu-*` tools.
3. **SSH login message**:
   - `/etc/update-motd.d/10-help-text` (Ubuntu's links) is diverted and
     replaced with one Beslintu line: version and update channel, e.g.
     ` * Beslintu 2026.12.09.1, updates from the stable channel`.
   - `/etc/update-motd.d/91-contract-ua-esm-status` (Pro advert) is diverted
     without a replacement. Diverted names end in `.ubuntu`, and run-parts
     skips names with a dot, so the moved copies never run.
   - Updates-available, reboot-required and the other notes stay.

Design change: DESIGN.md (branding section) and a new decision in
DECISIONS.md, in the implementing commit.

## Acceptance criteria
- [x] New user's first login on a real machine: no Ubuntu Pro or Insights
      page, the eclipse logo instead of the mascot
- [x] Software Updater doesn't open by itself; "restart required" still
      shows after a kernel update; no "new Ubuntu release" offer
- [x] `ssh` login shows the Beslintu line and no Ubuntu links or Pro advert
- [x] Upgrading from the published version adds the diversions without
      questions; removing beslintu-base gives Ubuntu's files back unchanged
- [x] `docs/BRANDING.md`: these three rows Beslintu or n/a; open count 1
      (the installer, M4); M3 marked done if the 004 checks are also done

## Test seams
- **Container test** (`tests/acceptance.sh`, every release):
  - vendor.conf skips exactly `ubuntu_pro;ubuntu_insights`; both mascot
    icons installed in hicolor
  - `release-upgrades` reads `Prompt=never`; the update-notifier settings
    read back the new values (`gsettings` with the compiled schemas)
  - `run-parts /etc/update-motd.d` output has the Beslintu line with the
    installed version and channel, and no `ubuntu.com`, `landscape` or
    `Ubuntu Pro`
  - upgrade from the published version: the three diversions are present
  - purge: no Beslintu diversions left; `10-help-text`, `91-...` and
    `release-upgrades` match Ubuntu's (md5 from `dpkg-query` / the package)
- **GTK lookup check** (gjs, release test): with the hicolor icon in place,
  `Gtk.IconTheme` resolves `ubuntu-mascot-light` to Beslintu's file and not
  to a resource path. This is the risky bit; if gjs can't reproduce the
  program's lookup, the owner check below decides.
- **Owner check**: a new test user on the dev disk (or the VM) logs in once
  and looks at the welcome; then the user is removed.

## Risks
- The mascot override depends on GTK's icon lookup order (G3 only; nothing
  breaks if it fails, the mascot just stays).
- Diverting conffiles of `base-files` and `ubuntu-pro-client`: same pattern
  as `/etc/issue` today, covered by the upgrade and purge tests (G2).
- A future Ubuntu update could add new pages or motd scripts; the container
  test only catches the ones named here.

## Comments
- 2026-12-09 (Claude Code): Released as 2026.12.09.3 and checked by the owner. M3 stays active only for spec 004's VM and dev disk splash checks.
