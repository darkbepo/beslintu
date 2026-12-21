#!/bin/bash
# Acceptance test. Runs as root inside a fresh ubuntu:26.04 container. Checks
# only what a machine can observe: installed packages, files, apt behaviour.
#   default:   candidate repo mounted read-only at /repo
#   /prev:     if mounted, the currently published repo: tests upgrading from it
#   LIVE=1:    the published repo on GitHub Pages, bootstrap fetched from there
#   CHANNEL=testing|stable (default testing)
set -uo pipefail
export DEBIAN_FRONTEND=noninteractive
FAIL=0
pass(){ printf '  \e[32mPASS\e[0m %s\n' "$*"; }
fail(){ printf '  \e[31mFAIL\e[0m %s\n' "$*"; FAIL=1; }
check(){ local d=$1; shift; if "$@" >/dev/null 2>&1; then pass "$d"; else fail "$d"; fi; }
section(){ printf '\n== %s\n' "$*"; }

CHANNEL=${CHANNEL:-testing}
LIVE=${LIVE:-}
# Recommends (firmware, drivers) are checked for existence, not downloaded on
# every run: linux-firmware alone is hundreds of MB.
echo 'APT::Install-Recommends "false";' > /etc/apt/apt.conf.d/00test-no-recommends
apt-get update -qq >/dev/null
[ -n "$LIVE" ] && apt-get install -y -qq wget ca-certificates >/dev/null

# Files beslintu-base ships, beyond the apt source and key.
APT_CONF=/etc/apt/apt.conf.d/80beslintu-timeouts
ZRAM_CONF=/usr/lib/systemd/zram-generator.conf.d/50-beslintu.conf
SYSCTL_CONF=/usr/lib/sysctl.d/90-beslintu.conf
JOURNAL_CONF=/usr/lib/systemd/journald.conf.d/50-beslintu.conf
UU_CONF=/etc/apt/apt.conf.d/52beslintu-unattended-upgrades

BESLINTU_PKGS(){ dpkg-query -W -f '${Package} ' 'beslintu-*' 2>/dev/null; }
purge_all(){ apt-get purge -y $(BESLINTU_PKGS) >/dev/null 2>&1; rm -rf /var/lib/beslintu /var/lib/apt/lists/*_repo_* /var/lib/apt/lists/*_prev_*; }
# base-files as the image ships it, to compare with after purge.
BF_VERIFY0=$(dpkg --verify base-files 2>&1)
APPS="brave-browser anydesk discord parsec universal-edit"
HELPER=/usr/lib/beslintu/vendor-apps
# A rootless container sees the host's /sys; the helper reads this fake
# power-supply tree instead, so the container is a desktop (no battery).
export BESLINTU_POWER_SUPPLY=/tmp/psu-desktop; mkdir -p $BESLINTU_POWER_SUPPLY
# LibreOffice, GSConnect (it pulls in GNOME Shell), the scanner app and
# Gutenprint are too big to install on every run: marked as removed by the
# user, so the helper skips them (also in the published version's upgrade
# test). The light ones it installs are tested.
HEAVY="libreoffice-writer libreoffice-calc libreoffice-impress libreoffice-gnome gnome-shell-extension-gsconnect simple-scan printer-driver-gutenprint"
skip_heavy(){ mkdir -p /var/lib/beslintu/vendor-apps; for p in $HEAVY; do : > /var/lib/beslintu/vendor-apps/pkg-$p.done; done; }

if [ -z "$LIVE" ] && [ -f /prev/dists/resolute-$CHANNEL/InRelease ]; then
  section "Upgrade from the published $CHANNEL version"
  # Mark the apps as handled so the upgrade test doesn't download them.
  mkdir -p /var/lib/beslintu/vendor-apps
  for a in $APPS firefox-snap beslintu-hardware; do : > /var/lib/beslintu/vendor-apps/$a.done; done
  skip_heavy
  if sh /prev/bootstrap.sh --channel "$CHANNEL" --repo file:///prev >/tmp/prev.log 2>&1; then
    OLD=$(dpkg-query -W -f '${Version}' beslintu-base)
    pass "published version $OLD installed"
    sed -i 's#^REPO=.*#REPO=file:///repo#' /etc/beslintu/beslintu.conf
    /usr/lib/beslintu/write-sources
    apt-get update -qq >/dev/null 2>&1
    NEW=$(apt-cache policy beslintu-base | awk '/Candidate:/{print $2}')
    # Would the automatic updater install the candidate? Use the candidate's
    # own settings file (the published version may not ship it yet).
    DEB=$(find /repo/pool -name "beslintu-base_${NEW}_all.deb" | head -1)
    rm -rf /tmp/cand; mkdir -p /tmp/cand
    if [ -n "$DEB" ] && dpkg-deb -x "$DEB" /tmp/cand && [ -f /tmp/cand$UU_CONF ]; then
      apt-get install -y -qq unattended-upgrades >/dev/null 2>&1
      [ -e $UU_CONF ] || { cp /tmp/cand$UU_CONF $UU_CONF; UU_TMP=1; }
      unattended-upgrade --dry-run --debug >/tmp/uu.log 2>&1
      UU_LIST=$(grep -E '^Packages that will be upgraded:' /tmp/uu.log | head -1)
      if grep -qw beslintu-base <<<"$UU_LIST" && grep -qw beslintu-desktop <<<"$UU_LIST"; then
        pass "automatic updater would install the newer Beslintu"
      else fail "automatic updater would not install the newer Beslintu"; grep -iE 'beslintu|allowed origins|upgraded' /tmp/uu.log | tail -10
           echo "-- end of the dry-run log:"; tail -15 /tmp/uu.log; fi
      [ -n "${UU_TMP:-}" ] && rm -f $UU_CONF
    fi
    # The Beslintu Updater's command (spec 014), from the new version, updates
    # the published one in one run (the install helper is tested later).
    if [ -x /tmp/cand/usr/lib/beslintu/update-now ]; then
      apt-get install -y -qq python3 >/dev/null 2>&1
      BESLINTU_UPDATE_HELPER=/bin/true /tmp/cand/usr/lib/beslintu/update-now </dev/null >/tmp/update-now.log 2>&1; RC=$?
      if [ $RC -eq 0 ] && grep -q '^result apt ok [1-9]' /tmp/update-now.log && grep -q '^end ok ' /tmp/update-now.log \
         && [ "$(dpkg-query -W -f '${Version}' beslintu-base)" = "$NEW" ]; then
        pass "update on demand: $OLD -> $NEW in one run ($(sed -n 's/^end ok //p' /tmp/update-now.log) updates)"
      else fail "update on demand from the published version (exit $RC)"; grep -v '^progress' /tmp/update-now.log | tail -15; fi
    fi
    if apt-get install -y $(BESLINTU_PKGS) </dev/null >/tmp/upgrade.log 2>&1; then pass "upgrade ran non-interactively"
    else fail "upgrade failed"; tail -20 /tmp/upgrade.log; fi
    check "upgraded $OLD -> $NEW" test "$(dpkg-query -W -f '${Version}' beslintu-base)" = "$NEW" -a "$OLD" != "$NEW"
    check "no config file prompts" bash -c '! grep -q "Configuration file" /tmp/upgrade.log'
    check "installed files match the new version" bash -c '[ -z "$(dpkg --verify $(dpkg-query -W -f "\${Package} " "beslintu-*"))" ]'
    check "apt source survived the upgrade" grep -qx 'URIs: file:///repo' /etc/apt/sources.list.d/beslintu.sources
  else
    fail "could not install the published version"; tail -20 /tmp/prev.log
  fi
  purge_all
fi

section "Fresh install via bootstrap ($CHANNEL channel${LIVE:+, live Pages site})"
# Old-style Brave/AnyDesk sources, as install-apps.sh left them on the dev disk.
apt-get install -y -qq curl ca-certificates python3 >/dev/null
# A fake GitHub release of Proton (the real one is 500 MB): vendor-apps,
# run by bootstrap, installs it from here.
FAKE_GH=/tmp/fake-gh; FAKE_PORT=18923
fake_proton(){  # tag [bad|odd]: publish a fake Proton release as the newest
  # Packed as the real ones are: one top folder named <tag>-x86_64. "odd":
  # its Wayland drivers aren't the ones Beslintu's fix was built for.
  local d=$FAKE_GH/ge/proton/$1; mkdir -p $d /tmp/fp/$1-x86_64; printf '#!/bin/sh\n' > /tmp/fp/$1-x86_64/proton; chmod 755 /tmp/fp/$1-x86_64/proton
  local a; for a in x86_64 i386; do
    mkdir -p /tmp/fp/$1-x86_64/files/lib/wine/$a-unix
    echo "$a driver${2:+ $2}" > /tmp/fp/$1-x86_64/files/lib/wine/$a-unix/winewayland.so
  done
  [ "${2:-}" = odd ] && set -- "$1"
  tar -czf $d/$1-x86_64.tar.gz -C /tmp/fp $1-x86_64
  if [ -n "${2:-}" ]; then echo "$(printf 0%.0s $(seq 128))  $1-x86_64.tar.gz" > $d/$1-x86_64.sha512sum
  else (cd $d && sha512sum $1-x86_64.tar.gz > $1-x86_64.sha512sum); fi
  echo $1 > $FAKE_GH/ge/proton/latest
}
fake_proton GE-Proton11-1
# Beslintu's driver fix, as scripts/build-proton-fix leaves it, for the fake
# drivers above: pin TAG makes TAG the version Proton is pinned to.
FAKE_FIX=/tmp/fake-fix
pin(){
  mkdir -p $FAKE_FIX/x86_64-unix $FAKE_FIX/i386-unix; echo "tag $1" > $FAKE_FIX/manifest
  local a; for a in x86_64 i386; do
    echo "$a fixed" > $FAKE_FIX/$a-unix/winewayland.so
    echo "$a-unix/winewayland.so $(echo "$a driver" | sha256sum | cut -d' ' -f1) $(sha256sum < $FAKE_FIX/$a-unix/winewayland.so | cut -d' ' -f1)" >> $FAKE_FIX/manifest
  done
}
pin GE-Proton11-1
export PROTON_FIX=$FAKE_FIX
# The same for Universal Edit (244 MB): a stand-in package with its menu entry.
fake_uedit(){  # version [bad]: publish a stand-in release as the newest
  local d=$FAKE_GH/ue/edit/v$1; rm -rf /tmp/ue; mkdir -p $d /tmp/ue/DEBIAN /tmp/ue/usr/share/applications
  printf 'Package: universal-edit\nVersion: %s\nArchitecture: amd64\nMaintainer: test <t@t>\nDescription: stand-in\n' $1 > /tmp/ue/DEBIAN/control
  printf '[Desktop Entry]\nType=Application\nName=Universal Edit\nExec=true %%f\n' > /tmp/ue/usr/share/applications/universal-edit.desktop
  echo other > $d/UniversalEdit-setup.exe
  dpkg-deb -b /tmp/ue $d/universal-edit_$1_amd64.deb >/dev/null; echo v$1 > $FAKE_GH/ue/edit/latest
  if [ -n "${2:-}" ]; then : > $d/.bad; fi
}
fake_uedit 1.0.0
python3 /tests/fake-releases.py $FAKE_GH $FAKE_PORT >/dev/null 2>&1 &
export PROTON_REPO=http://127.0.0.1:$FAKE_PORT/ge/proton
export UNIVERSAL_EDIT_REPO=http://127.0.0.1:$FAKE_PORT/ue/edit UNIVERSAL_EDIT_FREE_MB=1
mkdir -p /etc/apt/keyrings
curl -fsSLo /usr/share/keyrings/brave-browser-archive-keyring.gpg https://brave-browser-apt-release.s3.brave.com/brave-browser-archive-keyring.gpg
curl -fsSLo /etc/apt/keyrings/keys.anydesk.com.asc https://keys.anydesk.com/repos/DEB-GPG-KEY
echo "deb [arch=amd64 signed-by=/usr/share/keyrings/brave-browser-archive-keyring.gpg] https://brave-browser-apt-release.s3.brave.com/ stable main" > /etc/apt/sources.list.d/brave-browser-release.list
echo "deb [signed-by=/etc/apt/keyrings/keys.anydesk.com.asc] https://deb.anydesk.com all main" > /etc/apt/sources.list.d/anydesk-stable.list
if [ -n "$LIVE" ]; then
  wget -qO /tmp/bootstrap.sh https://darkbepo.github.io/beslintu/bootstrap.sh
  set -- --channel "$CHANNEL"
else
  cp /repo/bootstrap.sh /tmp/bootstrap.sh
  set -- --channel "$CHANNEL" --repo file:///repo
fi
skip_heavy
# No package lists at all, as on a machine installed without internet.
rm -rf /var/lib/apt/lists/*
if sh /tmp/bootstrap.sh "$@" >/tmp/bootstrap.log 2>&1; then
  pass "bootstrap.sh succeeded non-interactively"
else
  fail "bootstrap.sh failed"; tail -20 /tmp/bootstrap.log
fi
check "beslintu-base installed" dpkg -s beslintu-base
check "version file present" test -s /usr/lib/beslintu/version
check "apt source points at $CHANNEL" grep -qx "Suites: resolute-$CHANNEL" /etc/apt/sources.list.d/beslintu.sources
check "apt source uses the shipped keyring" grep -qx 'Signed-By: /usr/share/keyrings/beslintu-archive-keyring.asc' /etc/apt/sources.list.d/beslintu.sources
check "keyring installed" test -s /usr/share/keyrings/beslintu-archive-keyring.asc
check "no bootstrap leftovers" bash -c '! ls /etc/apt/sources.list.d/beslintu-bootstrap.sources /etc/apt/keyrings/beslintu-bootstrap.asc'
if sh /tmp/bootstrap.sh "$@" >/tmp/bootstrap2.log 2>&1; then pass "bootstrap can be run again"
else fail "bootstrap fails when run again"; tail -5 /tmp/bootstrap2.log; fi
OUT=$(apt-get update 2>&1); RC=$?
REPO_MSGS=$(grep -E '^(W|E):' <<<"$OUT" | grep -E 'file:/repo|beslintu|darkbepo' || true)
if [ $RC -eq 0 ] && [ -z "$REPO_MSGS" ] && [ -f /etc/apt/sources.list.d/beslintu.sources ]; then pass "apt update verifies the Beslintu signature"
else fail "apt update had problems with the Beslintu repo"; echo "$REPO_MSGS"; fi

if [ -n "$LIVE" ]; then
  check "default repo is the Pages site" grep -qx 'URIs: https://darkbepo.github.io/beslintu' /etc/apt/sources.list.d/beslintu.sources
fi

# Checks for system settings in this version (only once it ships them; the live
# site may still serve an older version).
if dpkg -L beslintu-base | grep -qx "$ZRAM_CONF"; then
section "System settings"
check "apt timeouts are 15 s, 1 retry" bash -c "apt-config dump | grep -qx 'Acquire::https::Timeout \"15\";' && apt-config dump | grep -qx 'Acquire::Retries \"1\";'"
check "zram: half of RAM up to 8 GB" grep -qx 'zram-size = min(ram / 2, 8192)' $ZRAM_CONF
check "zram: zstd, priority 100" bash -c "grep -qx 'compression-algorithm = zstd' $ZRAM_CONF && grep -qx 'swap-priority = 100' $ZRAM_CONF"
check "zram generator installed" dpkg -s systemd-zram-generator
check "sysctl: swappiness 100" grep -qx 'vm.swappiness = 100' $SYSCTL_CONF
check "sysctl: dirty ratios 5/10, cache pressure 50" bash -c "grep -qx 'vm.dirty_background_ratio = 5' $SYSCTL_CONF && grep -qx 'vm.dirty_ratio = 10' $SYSCTL_CONF && grep -qx 'vm.vfs_cache_pressure = 50' $SYSCTL_CONF"
check "journal capped at 200 MB" grep -qx 'SystemMaxUse=200M' $JOURNAL_CONF
if dpkg -L beslintu-base | grep -qx "$UU_CONF"; then
UU=$(apt-config dump)
check "automatic updates: Beslintu, Ubuntu updates, Brave, AnyDesk" bash -c 'for o in "origin=Beslintu" "origin=Ubuntu,archive=\${distro_codename}-updates" "origin=Brave Software" "origin=philandro Software GmbH"; do grep -qxF "Unattended-Upgrade::Origins-Pattern:: \"$o\";" <<<"$1" || exit 1; done' _ "$UU"
check "automatic updates: no automatic reboot" grep -qxF 'Unattended-Upgrade::Automatic-Reboot "false";' <<<"$UU"
check "automatic updates: daily list refresh and install on" bash -c 'grep -qxF "APT::Periodic::Update-Package-Lists \"1\";" <<<"$1" && grep -qxF "APT::Periodic::Unattended-Upgrade \"1\";" <<<"$1"' _ "$UU"
if [ -x /usr/lib/beslintu/update-power ]; then
check "automatic updates: on battery too, update-power decides" bash -c 'grep -qxF "Unattended-Upgrade::OnlyOnACPower \"false\";" <<<"$1"' _ "$UU"
for s in apt-daily apt-daily-upgrade; do
  check "$s: no mains-only rule, asks update-power" bash -c 'f=/usr/lib/systemd/system/$1.service.d/50-beslintu.conf; grep -qx "ConditionACPower=" $f && grep -qx "ExecCondition=/usr/lib/beslintu/update-power" $f' _ $s
done
check "a skipped install is tried again every hour" grep -qxF 'OnCalendar=*-*-* 07..23:00' /usr/lib/systemd/system/apt-daily-upgrade.timer.d/50-beslintu.conf
check "update-power: charger, battery level, no battery" bash /tests/update-power.sh /usr/lib/beslintu/update-power
fi
check "unattended-upgrades installed" dpkg -s unattended-upgrades
fi
REC=$(dpkg-query -W -f '${Recommends}' beslintu-base | tr -d ' ' | tr ',' ' ')
for p in linux-firmware amd64-microcode intel-microcode mesa-vulkan-drivers mesa-va-drivers \
         intel-media-va-driver-non-free i965-va-driver thermald power-profiles-daemon switcheroo-control; do
  case " $REC " in *" $p "*) ;; *) fail "hardware package $p not recommended"; continue ;; esac
  check "hardware package $p recommended and in the archive" apt-cache show "$p"
done
if [ -x /usr/lib/beslintu/battery-care ]; then
for p in printer-driver-escpr printer-driver-gutenprint simple-scan; do
  case " $REC " in *" $p "*) ;; *) fail "printing package $p not recommended"; continue ;; esac
  check "printing package $p recommended and in the archive" apt-cache show "$p"
done
check "printing: Ubuntu's CUPS, driverless printing, HP, Brother, Samsung and scanner pieces in the archive" \
  apt-cache show cups cups-browsed ipp-usb sane-airscan hplip printer-driver-brlaser printer-driver-splix printer-driver-foo2zjs
fi

if [ -x /usr/lib/beslintu/brand ]; then
section "Branding (name and logo)"
check "os-release: NAME is Beslintu" bash -c '[ "$(. /etc/os-release && echo "$NAME")" = Beslintu ]'
check "os-release: PRETTY_NAME is Ubuntu's with Beslintu's name" bash -c 'u=$(. /usr/lib/os-release.ubuntu && echo "$PRETTY_NAME"); [ "$(. /etc/os-release && echo "$PRETTY_NAME")" = "Beslintu ${u#Ubuntu }" ] && [ "$u" != "${u#Ubuntu 26.04}" ]'
check "os-release: ID stays ubuntu, version fields unchanged" bash -c 'for k in ID ID_LIKE VERSION_ID VERSION_CODENAME UBUNTU_CODENAME; do [ "$(. /usr/lib/os-release && eval echo \$$k)" = "$(. /usr/lib/os-release.ubuntu && eval echo \$$k)" ] || exit 1; done; [ "$(. /usr/lib/os-release && echo $ID)" = ubuntu ]'
check "os-release: Beslintu logo and home page" bash -c '. /etc/os-release && [ "$LOGO" = beslintu-logo ] && [ "$HOME_URL" = https://beslintu.polisi.dk/ ]'
check "Ubuntu's name files kept aside as *.ubuntu (diverted)" bash -c 'for f in /usr/lib/os-release /etc/issue /etc/issue.net /etc/lsb-release; do [ "$(dpkg-divert --listpackage $f)" = beslintu-base ] && [ -s $f.ubuntu ] || exit 1; done'
check "console login and issue.net say Beslintu" bash -c 'grep -q "^Beslintu 26.04" /etc/issue && grep -q "^Beslintu 26.04" /etc/issue.net'
check "lsb-release: Beslintu description, DISTRIB_ID stays Ubuntu" bash -c 'grep -q "^DISTRIB_DESCRIPTION=\"Beslintu 26.04" /etc/lsb-release && grep -qx DISTRIB_ID=Ubuntu /etc/lsb-release'
check "logo icons and bitmaps installed" bash -c 'for f in scalable/apps/beslintu-logo.svg scalable/apps/beslintu-logo-text.svg scalable/apps/beslintu-logo-text-dark.svg 256x256/apps/beslintu-logo.png; do test -s /usr/share/icons/hicolor/$f || exit 1; done; test -s /usr/share/pixmaps/beslintu-logo-text-dark.png'
if [ -e /etc/default/grub.d/80-beslintu-quiet.cfg ]; then   # from 2026.12.07 on
check "quiet boot: options added after Ubuntu's own" bash -c 'GRUB_CMDLINE_LINUX_DEFAULT="quiet splash"; . /etc/default/grub.d/80-beslintu-quiet.cfg; [ "$GRUB_CMDLINE_LINUX_DEFAULT" = "quiet splash loglevel=3 rd.udev.log_level=3 systemd.show_status=auto rd.systemd.show_status=auto vt.global_cursor_default=0" ]'
check "quiet boot: no GRUB rebuild in a container" bash -c '! test -e /var/lib/beslintu/grub.sum'
fi
# A base-files update must brand the files again, with no question asked.
echo 'NAME="stale"' > /usr/lib/os-release; echo stale > /etc/issue
OUT=$(apt-get install -y --reinstall base-files 2>&1 </dev/null); RC=$?
if [ $RC -eq 0 ] && ! grep -qi 'configuration file' <<<"$OUT"; then pass "base-files update runs without questions"; else fail "base-files update"; tail -5 <<<"$OUT"; fi
check "base-files update brands the name files again" bash -c '[ "$(. /etc/os-release && echo "$NAME")" = Beslintu ] && grep -q "^Beslintu" /etc/issue'

if [ -e /etc/gnome-initial-setup/vendor.conf ]; then   # from spec 008 on
section "Ubuntu's welcome, Software Updater and SSH message"
SPEC008=1
check "welcome: Ubuntu Pro and Insights pages skipped" bash -c '[ "$(sed -n "s/^skip=//p" /etc/gnome-initial-setup/vendor.conf)" = "ubuntu_pro;ubuntu_insights" ]'
check "welcome: Beslintu logo under both mascot icon names" bash -c 'for v in light dark; do cmp -s /usr/share/icons/hicolor/scalable/actions/ubuntu-mascot-$v.svg /usr/share/icons/hicolor/scalable/apps/beslintu-logo.svg || exit 1; done'
check "Ubuntu's help links, release offer and Pro advert diverted" bash -c 'for f in /etc/update-motd.d/10-help-text /etc/update-manager/release-upgrades /etc/update-motd.d/91-contract-ua-esm-status; do [ "$(dpkg-divert --listpackage $f)" = beslintu-base ] || exit 1; done; test -s /etc/update-motd.d/10-help-text.ubuntu'
# A desktop has Ubuntu's release upgrader and Pro client; installed after
# Beslintu they must not bring the release offer or the advert back.
apt-get install -y -qq ubuntu-release-upgrader-core ubuntu-pro-client >/dev/null 2>&1
check "release upgrader installed later: no release offers" bash -c 'grep -qx Prompt=never /etc/update-manager/release-upgrades && grep -qx Prompt=lts /etc/update-manager/release-upgrades.ubuntu'
check "Pro client installed later: its advert stays aside" bash -c '! test -e /etc/update-motd.d/91-contract-ua-esm-status && test -s /etc/update-motd.d/91-contract-ua-esm-status.ubuntu'
MOTD=$(run-parts /etc/update-motd.d 2>/dev/null)
check "SSH message: Beslintu line with version and channel" grep -qxF " * Beslintu $(dpkg-query -W -f '${Version}' beslintu-base), updates from the $CHANNEL channel" <<<"$MOTD"
check "SSH message: no Ubuntu links or Pro advert" bash -c '! grep -qiE "ubuntu\.com|landscape|ubuntu pro" <<<"$1"' _ "$MOTD"
fi
fi
fi

if dpkg -s beslintu-desktop >/dev/null 2>&1 || apt-cache show beslintu-desktop >/dev/null 2>&1; then
section "Apps (beslintu-desktop)"
check "beslintu-desktop installed (base + apps)" bash -c 'dpkg -s beslintu-desktop && dpkg -s beslintu-apps'
check "old Brave/AnyDesk sources moved aside" bash -c '! ls /etc/apt/sources.list.d/brave-browser-release.list /etc/apt/sources.list.d/anydesk-stable.list && ls /var/lib/beslintu/replaced-sources/anydesk-stable.list'
check "Brave installed from Brave's repo" bash -c 'dpkg -s brave-browser && apt-cache policy brave-browser | grep -q brave-browser-apt-release.s3.brave.com'
check "AnyDesk installed from AnyDesk's repo" bash -c 'dpkg -s anydesk && apt-cache policy anydesk | grep -q deb.anydesk.com'
check "Discord installed" dpkg -s discord
check "Parsec installed" dpkg -s parsec
check "Firefox pinned away" bash -c 'apt-cache policy firefox | grep -qx "  Candidate: (none)"'
check "dock override has Brave, not Firefox" bash -c 'f=/usr/share/glib-2.0/schemas/90_beslintu.gschema.override; grep -q brave-browser.desktop $f && ! grep -q firefox $f'
check "updater timer enabled" test -L /etc/systemd/system/timers.target.wants/beslintu-vendor-apps.timer
check "updater service installed" test -f /usr/lib/systemd/system/beslintu-vendor-apps.service
N0=$(grep -c ' install \| upgrade ' /var/log/dpkg.log)
OUT=$($HELPER 2>&1); RC=$?
if [ $RC -eq 0 ] && [ "$N0" -eq "$(grep -c ' install \| upgrade ' /var/log/dpkg.log)" ] \
   && grep -q 'discord .*up to date' <<<"$OUT" && grep -q 'parsec.*up to date' <<<"$OUT"; then
  pass "updater: nothing to do when current"; else fail "updater: nothing to do when current"; echo "$OUT"; fi
rm -f /var/lib/beslintu/vendor-apps/parsec.etag
OUT=$(DISCORD_URL=http://127.0.0.1:9/ PARSEC_URL=http://127.0.0.1:9/ $HELPER 2>&1); RC=$?
if [ $RC -eq 0 ] && grep -q 'no answer' <<<"$OUT"; then pass "updater: exits 0 when offline"
else fail "updater: exits 0 when offline"; echo "$OUT"; fi
# Parsec's client with FFmpeg 8 (spec 025).
PD=/usr/bin/parsecd
elf(){ [ "$(head -c4 "$1" 2>/dev/null | od -An -c | tr -d ' ')" = 177ELF ]; }
parsec_wrapped(){ [ "$(dpkg-divert --listpackage $PD)" = beslintu-parsec ] && elf $PD.vendor && ! elf $PD && grep -q 'exec /usr/bin/parsecd.vendor' $PD; }
check "Parsec: beslintu-parsec installed (Recommends)" dpkg -s beslintu-parsec
check "Parsec: its program diverted to parsecd.vendor, Beslintu's wrapper in its place" parsec_wrapped
check "Parsec: FFmpeg 8 alone lacks avcodec_close" bash -c '[ "$(python3 /tests/parsec-shim.py)" = avcodec_close ]'
check "Parsec: through the shim every function it needs is found" env LD_LIBRARY_PATH=/usr/lib/beslintu/parsec python3 /tests/parsec-shim.py
shim_for_parsec_only(){ grep -qF 'LD_LIBRARY_PATH=/usr/lib/beslintu/parsec${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}' $PD && ! grep -rqs beslintu/parsec /etc/ld.so.conf /etc/ld.so.conf.d; }
check "Parsec: the wrapper puts the shim first, for Parsec only" shim_for_parsec_only
if curl -fsSL --max-time 300 -o /tmp/parsec.deb https://builds.parsec.app/package/parsec-linux.deb && dpkg -i /tmp/parsec.deb >/dev/null 2>&1; then
  check "Parsec: an update of Parsec keeps the wrapper" parsec_wrapped
else fail "Parsec: could not download or reinstall Parsec"; fi
apt-get remove -y -qq beslintu-parsec >/dev/null 2>&1
parsec_own(){ elf $PD && ! test -e $PD.vendor && [ -z "$(dpkg-divert --listpackage $PD)" ] && dpkg -S $PD | grep -q '^parsec:'; }
check "Parsec: removing beslintu-parsec puts Parsec's own program back" parsec_own
apt-get install -y -qq beslintu-parsec >/dev/null 2>&1
check "Parsec: installed again, wrapped again" parsec_wrapped
# Universal Edit (spec 016), from a fake GitHub, on both channels.
if [ -e /etc/xdg/ubuntu-mimeapps.list ]; then
uev(){ dpkg-query -W -f '${db:Status-Status} ${Version}' universal-edit 2>/dev/null; }
ue(){ OUT=$("$@" $HELPER 2>&1 | grep universal-edit); }
ue_is(){  # what, expected state, expected words in the log
  if [ "$(uev)" = "$2" ] && grep -q "$3" <<<"$OUT"; then pass "Universal Edit: $1"
  else fail "Universal Edit: $1"; echo "  has '$(uev)', log: $OUT"; fi
}
UEM=/var/lib/beslintu/vendor-apps/universal-edit.done
check "Universal Edit: installed by the bootstrap on $CHANNEL" test "$(uev)" = "installed 1.0.0"
ue env
ue_is "nothing to do when current" "installed 1.0.0" "1.0.0 is up to date"
fake_uedit 1.1.0 bad
ue env; ue_is "a download that doesn't match its checksum is refused" "installed 1.0.0" "doesn't match its checksum"
fake_uedit 1.2.0
ue env UNIVERSAL_EDIT_FREE_MB=999999999; ue_is "too little disk space: waits" "installed 1.0.0" "MB free"
ue env UNIVERSAL_EDIT_REPO=http://127.0.0.1:9/x; ue_is "offline: waits" "installed 1.0.0" "no answer from GitHub"
ue env; ue_is "a newer release is installed" "installed 1.2.0" "installed universal-edit 1.2.0"
check "Universal Edit: no downloads left behind" bash -c '! ls -d /var/tmp/beslintu-universal-edit.*'
apt-get purge -y universal-edit >/dev/null 2>&1
ue env; ue_is "removed by the user, it stays removed" "" ""
apt-get install -y -qq python3-gi >/dev/null 2>&1
OUT=$(python3 /tests/default-apps.py /etc/xdg 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "default apps: $(grep -c '^PASS' <<<"$OUT") checks (Universal Edit, others kept, user's choice, gone)"
else fail "default apps"; grep -A1 -E 'FAIL|Error' <<<"$OUT"; fi
check "Universal Edit doesn't ask to take Office and web files" grep -qx 'asked_default_viewer=true' "/etc/xdg/UniversalEdit/Universal Edit.conf"
fi
# Updates on demand (spec 014): the real command on this machine.
OUT=$(python3 /tests/update-now.py /usr/lib/beslintu/update-now 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "update command: $(grep -c '^PASS' <<<"$OUT") checks with fake apt, snap and helper"
else fail "update command"; grep FAIL -A2 <<<"$OUT"; fi
/usr/lib/beslintu/update-now </dev/null >/tmp/un1.log 2>&1; RC=$?
if [ $RC -eq 0 ] && grep -qx 'step helper' /tmp/un1.log && grep -q '^result helper ok' /tmp/un1.log && grep -qx 'result snap skipped 0' /tmp/un1.log \
   && grep -q '^end ok' /tmp/un1.log; then pass "update on demand: apt, the install helper and snaps (none here) in one run"
else fail "update on demand: full run (exit $RC)"; grep -v '^progress' /tmp/un1.log | tail -15; fi
/usr/lib/beslintu/update-now </dev/null >/tmp/un2.log 2>&1; RC=$?
if [ $RC -eq 0 ] && grep -qx 'end ok 0' /tmp/un2.log; then pass "update on demand: a second run finds nothing new"
else fail "update on demand: second run (exit $RC)"; grep -E '^(result|end|log vendor-apps)' /tmp/un2.log; fi
POL=/usr/share/polkit-1/actions/org.beslintu.update.policy
check "update on demand: always the admin password (remembered briefly), only for update-now" bash -c "grep -q '<allow_active>auth_admin_keep</allow_active>' $POL && grep -q '<allow_any>auth_admin</allow_any>' $POL && ! grep -qE '<allow_[a-z]+>yes<' $POL && grep -q 'exec.path\">/usr/lib/beslintu/update-now<' $POL"
# Login script, with gsettings/xdg-settings stubbed.
mkdir -p /tmp/stub /tmp/u
printf '#!/bin/sh\ncase $1 in get) cat /tmp/stub/fav;; set) printf %%s "$4" > /tmp/stub/fav;; esac\n' > /tmp/stub/gsettings
printf '#!/bin/sh\ncase $1 in get) cat /tmp/stub/browser;; set) printf %%s "$3" > /tmp/stub/browser;; esac\n' > /tmp/stub/xdg-settings
chmod +x /tmp/stub/gsettings /tmp/stub/xdg-settings
printf "%s" "['firefox_firefox.desktop', 'org.gnome.Nautilus.desktop']" > /tmp/stub/fav; printf firefox_firefox.desktop > /tmp/stub/browser
HOME=/tmp/u PATH=/tmp/stub:$PATH /usr/lib/beslintu/user-setup
check "login script: Brave replaces Firefox in the dock" grep -qx "\['brave-browser.desktop', 'org.gnome.Nautilus.desktop'\]" /tmp/stub/fav
check "login script: Brave is the default browser" grep -qx brave-browser.desktop /tmp/stub/browser
printf "%s" "['org.gnome.Nautilus.desktop']" > /tmp/stub/fav
HOME=/tmp/u PATH=/tmp/stub:$PATH /usr/lib/beslintu/user-setup
check "login script: runs only once per user" grep -qx "\['org.gnome.Nautilus.desktop'\]" /tmp/stub/fav
check "Brave gets WebGPU through its Vulkan flag, once per user" bash -c 'grep -q "^/usr/lib/beslintu/brave-webgpu" /usr/lib/beslintu/user-setup && python3 -I /tests/brave-webgpu.py /usr/lib/beslintu/brave-webgpu'
check "login script starts at login" grep -qx 'Exec=/usr/lib/beslintu/user-setup' /etc/xdg/autostart/beslintu-user-setup.desktop
# Keyring script, against a real gnome-keyring in a throwaway session.
check "keyring script starts at login" grep -qx 'Exec=/usr/lib/beslintu/keyring-setup' /etc/xdg/autostart/beslintu-keyring-setup.desktop
apt-get install -y -qq gnome-keyring python3-gi dbus-daemon > /tmp/keyring-apt.log 2>&1 || { echo "APT FAILED:"; tail -20 /tmp/keyring-apt.log; }
OUT=$(timeout 300 /tests/keyring-setup 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "keyring script: $(grep -c '^PASS' <<<"$OUT") checks (asks once, then apps never ask)"
else fail "keyring script"; grep -E 'FAIL|Error' <<<"$OUT"; fi

if [ -x /usr/lib/beslintu/battery-care ]; then
section "Everyday (printers, Office files, battery, disk, phone)"
OUT=$(bash /tests/usb-check.sh /usr/lib/beslintu/usb-check 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "USB disk without beslintu-portable: $(grep -c '^PASS' <<<"$OUT") tests (told once at login with the fix)"
else fail "USB disk check"; grep '^FAIL' <<<"$OUT"; fi
check "USB disk check runs at login" grep -qx "Exec=/usr/lib/beslintu/usb-check" /etc/xdg/autostart/beslintu-usb-check.desktop
# Packages added later reach older machines once, through the helper.
check "the helper installed the printer driver, fonts and iPhone tools once" bash -c 'for p in printer-driver-escpr fonts-crosextra-carlito fonts-crosextra-caladea fonts-liberation2 libimobiledevice-utils ifuse; do dpkg -s $p | grep -q "Status: install ok installed" && test -e /var/lib/beslintu/vendor-apps/pkg-$p.done || exit 1; done'
check "packages the user removed aren't installed (LibreOffice, GSConnect here)" bash -c '! dpkg -s libreoffice-writer gnome-shell-extension-gsconnect 2>/dev/null | grep -q "Status: install ok installed"'
apt-get remove -y ifuse >/dev/null 2>&1; $HELPER >/dev/null 2>&1
check "a package the user removed later stays removed" bash -c '! dpkg -s ifuse 2>/dev/null | grep -q "Status: install ok installed"'
REC=$(dpkg-query -W -f '${Recommends}' beslintu-apps | tr -d ' ' | tr ',' ' ')
for p in libreoffice-writer libreoffice-calc libreoffice-impress libreoffice-gnome fonts-crosextra-carlito \
         fonts-crosextra-caladea fonts-liberation2 gnome-shell-extension-gsconnect libimobiledevice-utils ifuse; do
  case " $REC " in *" $p "*) ;; *) fail "app package $p not recommended"; continue ;; esac
  check "app package $p recommended and in the archive" apt-cache show "$p"
done
check "every install-once package is a Recommends" bash -c 'for f in /usr/lib/beslintu/install-once.d/*; do for p in $(sed "s/#.*//" $f); do grep -qw "$p" <<<"$(dpkg-query -W -f "\${Recommends} " beslintu-base beslintu-apps)" || exit 1; done; done'
# Office files: LibreOffice's own configuration, read headless.
apt-get install -y -qq libreoffice-core-nogui libreoffice-writer-nogui libreoffice-calc-nogui \
  libreoffice-impress-nogui python3-uno fontconfig > /tmp/lo-apt.log 2>&1 || { echo "APT FAILED:"; tail -5 /tmp/lo-apt.log; }
OUT=$(timeout 180 python3 /tests/lo-defaults.py 2>&1)
if grep -qx 'com.sun.star.text.TextDocument = MS Word 2007 XML' <<<"$OUT" &&
   grep -qx 'com.sun.star.sheet.SpreadsheetDocument = Calc MS Excel 2007 XML' <<<"$OUT" &&
   grep -qx 'com.sun.star.presentation.PresentationDocument = Impress MS PowerPoint 2007 XML' <<<"$OUT"; then
  pass "LibreOffice saves as Word, Excel and PowerPoint by default"; else fail "LibreOffice default save formats"; echo "$OUT"; fi
check "LibreOffice doesn't ask \"Keep current format\"" grep -qx 'WarnAlienFormat = False' <<<"$OUT"
check "Microsoft's font names give the same-size free fonts" bash -c '[ "$(fc-match -f %{family} Calibri)" = Carlito ] && [ "$(fc-match -f %{family} Cambria)" = Caladea ] && [ "$(fc-match -f %{family} Arial)" = "Liberation Sans" ] && [ "$(fc-match -f %{family} "Times New Roman")" = "Liberation Serif" ] && [ "$(fc-match -f %{family} "Courier New")" = "Liberation Mono" ]'
cp /etc/default/locale /tmp/locale.bak 2>/dev/null; echo 'LANG=da_DK.UTF-8' > /etc/default/locale
$HELPER >/dev/null 2>&1
check "LibreOffice in the machine's language (Danish here)" bash -c 'dpkg -s libreoffice-l10n-da | grep -q "Status: install ok installed"'
if [ -f /tmp/locale.bak ]; then cp /tmp/locale.bak /etc/default/locale; else rm -f /etc/default/locale; fi
apt-get purge -y -qq $(dpkg-query -W -f '${Package} ' 'libreoffice*' 2>/dev/null) python3-uno >/dev/null 2>&1; apt-get autoremove -y -qq >/dev/null 2>&1
# Battery care, against a fake UPower.
check "battery care starts at boot" test -L /etc/systemd/system/multi-user.target.wants/beslintu-battery-care.service
OUT=$(timeout 120 python3 -W ignore /tests/battery-care.py 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "battery care: $(grep -c '^PASS' <<<"$OUT") tests (on once per battery, a user's off stays off)"
else fail "battery care"; grep -A3 FAIL <<<"$OUT"; fi
# Self-cleaning: GNOME's and apt's settings, then the cleaner on a 64 MB disk.
check "apt cleans its download cache weekly" bash -c 'apt-config dump | grep -qxF "APT::Periodic::AutocleanInterval \"7\";"'
check "old kernels are removed automatically" bash -c '! apt-config dump | grep -qxF "Unattended-Upgrade::Remove-Unused-Kernel-Packages \"false\";"'
apt-get install -y -qq gsettings-desktop-schemas libglib2.0-bin >/dev/null 2>&1
privacy_ok(){
  rm -rf /tmp/sch; mkdir -p /tmp/sch; cp /usr/share/glib-2.0/schemas/*.xml /usr/share/glib-2.0/schemas/90_beslintu-base.gschema.override /tmp/sch/
  glib-compile-schemas /tmp/sch 2>/dev/null || return 1
  g(){ GSETTINGS_SCHEMA_DIR=/tmp/sch GSETTINGS_BACKEND=memory gsettings get org.gnome.desktop.privacy "$1"; }
  [ "$(g remove-old-trash-files)" = true ] && [ "$(g remove-old-temp-files)" = true ] && [ "$(g old-files-age)" = "uint32 30" ]
}
check "trash and temporary files older than 30 days go by themselves" privacy_ok
check "disk check runs daily" test -L /etc/systemd/system/timers.target.wants/beslintu-disk-care.timer
if mountpoint -q /small; then
# A 64 MB disk stands for the system disk; limits 1 MB (clean) and 8 MB (warn).
DC=/usr/lib/beslintu/disk-care
junk(){ mkdir -p /var/cache/apt/archives /var/crash /var/cache/beslintu/proton /home/kid
  echo x > /var/cache/apt/archives/fake_1_all.deb; echo x > /var/crash/_usr_bin_foo.1000.crash
  echo x > /var/cache/beslintu/proton/GE-Proton.tar.gz; echo mine > /home/kid/video.mp4; }
cleaned(){ ! ls /var/cache/apt/archives/fake_1_all.deb /var/crash/_usr_bin_foo.1000.crash /var/cache/beslintu/proton/GE-Proton.tar.gz 2>/dev/null; }
junk; OUT=$(DISK_CARE_MOUNT=/small DISK_CARE_MIN_KB=1024 DISK_CARE_WARN_KB=8192 $DC 2>&1); RC=$?
check "disk cleaner: nothing done when there's space" bash -c "[ $RC -eq 0 ] && test -e /var/cache/apt/archives/fake_1_all.deb && ! grep -q cleaning <<<'$OUT'"
head -c 60M /dev/zero > /small/fill
OUT=$(DISK_CARE_MOUNT=/small DISK_CARE_MIN_KB=1024 DISK_CARE_WARN_KB=8192 $DC 2>&1)
if cleaned && grep -q 'cleaning up' <<<"$OUT" && ! grep -q 'telling the users' <<<"$OUT"; then
  pass "disk cleaner: low on space, caches cleaned, no warning yet"; else fail "disk cleaner: low on space"; echo "$OUT"; fi
junk; head -c 3M /dev/zero > /small/fill2
OUT=$(DISK_CARE_MOUNT=/small DISK_CARE_MIN_KB=1024 DISK_CARE_WARN_KB=8192 $DC 2>&1); RC=$?
if [ $RC -eq 0 ] && cleaned && grep -q 'telling the users' <<<"$OUT"; then
  pass "disk cleaner: still nearly full, the users are told"; else fail "disk cleaner: nearly full"; echo "$OUT"; fi
check "disk cleaner never touches anyone's own files" grep -qx mine /home/kid/video.mp4
rm -rf /small/fill /small/fill2 /home/kid
fi
fi

if apt-cache show beslintu-games >/dev/null 2>&1; then
section "Games (beslintu-games)"
GH=/usr/lib/beslintu/games/steps
check "the helper installed beslintu-games (once)" bash -c 'dpkg -s beslintu-games | grep -q "Status: install ok installed" && test -e /var/lib/beslintu/vendor-apps/beslintu-games.done'
check "beslintu-desktop recommends beslintu-games" bash -c 'dpkg-query -W -f "\${Recommends}" beslintu-desktop | grep -q beslintu-games'
check "32-bit (i386) packages turned on" bash -c 'dpkg --print-foreign-architectures | grep -qx i386'
check "Steam installed from Valve's repo, with its 32-bit libraries" bash -c 'dpkg -s steam-launcher && dpkg -s steam-libs-i386:i386 && apt-cache policy steam-launcher | grep -q repo.steampowered.com'
check "Steam's own source is the only Valve source" bash -c '[ "$(grep -rlE "^[^#]*repo\.steampowered\.com" /etc/apt/sources.list.d/ | wc -l)" = 1 ]'
OUT=$(apt-get update 2>&1); RC=$?
if [ $RC -eq 0 ] && ! grep -E '^(E|W):' <<<"$OUT" | grep -qiE 'steam|i386'; then pass "apt update has no problems with Steam's repo or i386"
else fail "apt update with Steam's repo and i386"; grep -E '^(E|W):' <<<"$OUT"; fi
check "automatic updates take Steam from Valve's repo" bash -c 'apt-config dump | grep -qxF "Unattended-Upgrade::Origins-Pattern:: \"origin=Valve Software LLC\";"'
check "controllers: Steam's rules let games use PlayStation, Xbox, Nintendo, 8BitDo, PDP and Hori pads" bash -c 'r=/lib/udev/rules.d/60-steam-input.rules; for v in 054c 045e 057e 2dc8 0e6f 0f0d; do grep -qi "idVendor}==\"$v\"\|$v:" $r || exit 1; done; grep -q "KERNEL==\"uinput\".*uaccess" $r'
check "GameMode installed" bash -c 'dpkg -s gamemode && test -x /usr/games/gamemoderun'
check "Heroic installed" bash -c 'dpkg -s heroic && test -s /usr/share/applications/heroic.desktop'
check "umu-launcher installed" bash -c 'dpkg -s umu-launcher python3-umu-launcher && command -v umu-run'
check "the games package carries the fixed Wayland drivers its manifest names, untouched" bash -c 'm=/usr/lib/beslintu/games/proton-fix/manifest; grep -q "^tag GE-Proton" $m && [ "$(grep -c "winewayland.so " $m)" = 2 ] && while read -r f o x; do [ "$f" = tag ] || [ "${f#\#}" != "$f" ] || [ "$(sha256sum < /usr/lib/beslintu/games/proton-fix/$f | cut -d" " -f1)" = "$x" ] || exit 1; done < $m'
check "Proton installed at the pinned version" bash -c '[ "$(readlink /var/lib/beslintu/proton/current)" = GE-Proton11-1 ] && test -x /var/lib/beslintu/proton/current/proton'
fixed(){  # tag: Proton tag has Beslintu's Wayland fix and settings
  local d=/var/lib/beslintu/proton/$1
  grep -qx "x86_64 fixed" $d/files/lib/wine/x86_64-unix/winewayland.so && grep -qx "i386 fixed" $d/files/lib/wine/i386-unix/winewayland.so \
    && grep -qx "x86_64 driver" $d/files/lib/wine/x86_64-unix/winewayland.so.orig \
    && grep -q '"PROTON_ENABLE_WAYLAND": "1"' $d/user_settings.py && grep -q "\"FONTCONFIG_FILE\": \"$d/beslintu-fonts.conf\"" $d/user_settings.py \
    && grep -q '<const>rgb</const>' $d/beslintu-fonts.conf && python3 -c "exec(open('$d/user_settings.py').read())"
}
check "Proton gets Beslintu's fixed Wayland drivers and draws through Wayland" fixed GE-Proton11-1
N0=$(grep -c ' install \| upgrade ' /var/log/dpkg.log)
OUT=$($HELPER 2>&1); RC=$?
if [ $RC -eq 0 ] && [ "$N0" -eq "$(grep -c ' install \| upgrade ' /var/log/dpkg.log)" ] \
   && grep -q 'heroic .*up to date' <<<"$OUT" && grep -q 'umu-launcher .*up to date' <<<"$OUT" && grep -q 'proton GE-Proton11-1 is up to date' <<<"$OUT"; then
  pass "games: nothing to do when current"; else fail "games: nothing to do when current"; echo "$OUT"; fi
T0=$(stat -c %Y /var/lib/beslintu/proton/GE-Proton11-1/user_settings.py /var/lib/beslintu/proton/GE-Proton11-1/files/lib/wine/x86_64-unix/winewayland.so)
fake_proton GE-Proton11-2
OUT=$($HELPER 2>&1)
if [ "$(readlink /var/lib/beslintu/proton/current)" = GE-Proton11-1 ] && ! test -e /var/lib/beslintu/proton/GE-Proton11-2 \
   && [ "$T0" = "$(stat -c %Y /var/lib/beslintu/proton/GE-Proton11-1/user_settings.py /var/lib/beslintu/proton/GE-Proton11-1/files/lib/wine/x86_64-unix/winewayland.so)" ]; then
  pass "a newer GE release doesn't replace the pinned Proton; the fix isn't written again"
else fail "a newer GE release doesn't replace the pinned Proton; the fix isn't written again"; grep proton <<<"$OUT"; fi
pin GE-Proton11-2
OUT=$($HELPER 2>&1)
check "a new pin (a Beslintu update) replaces the old Proton, fixed" fixed GE-Proton11-2
check "a new pin replaces the old Proton" bash -c '[ "$(readlink /var/lib/beslintu/proton/current)" = GE-Proton11-2 ] && test -x /var/lib/beslintu/proton/current/proton && ! test -e /var/lib/beslintu/proton/GE-Proton11-1 && ! ls /var/cache/beslintu/proton/*.tar.gz'
fake_proton GE-Proton11-3 bad
pin GE-Proton11-3
OUT=$($HELPER 2>&1)
if grep -q "doesn't match its checksum" <<<"$OUT" && [ "$(readlink /var/lib/beslintu/proton/current)" = GE-Proton11-2 ]; then pass "a Proton download with the wrong checksum is refused"
else fail "a Proton download with the wrong checksum is refused"; grep proton <<<"$OUT"; fi
# A Proton whose drivers aren't the ones the fix was built for: installed,
# but nothing put over it, so it stays on X11.
fake_proton GE-Proton11-4 odd
pin GE-Proton11-4
OUT=$($HELPER 2>&1)
d=/var/lib/beslintu/proton/GE-Proton11-4
if [ "$(readlink /var/lib/beslintu/proton/current)" = GE-Proton11-4 ] && grep -qx "x86_64 driver odd" $d/files/lib/wine/x86_64-unix/winewayland.so \
   && ! test -e $d/user_settings.py && ! test -e $d/files/lib/wine/x86_64-unix/winewayland.so.orig && grep -q "isn't the one the Wayland fix was built for" <<<"$OUT"; then
  pass "a Proton the fix wasn't built for gets no fix and stays on X11"
else fail "a Proton the fix wasn't built for gets no fix and stays on X11"; grep proton <<<"$OUT"; fi
fake_proton GE-Proton11-2; pin GE-Proton11-2
OUT=$($HELPER 2>&1)
# Machines from before 2026-12-15 kept Proton under /usr, which Steam's
# container (steamrt4) won't take in: the copy there moves, no download.
mv /var/lib/beslintu/proton /usr/lib/beslintu/proton
OUT=$($HELPER 2>&1)
if [ "$(readlink /var/lib/beslintu/proton/current)" = GE-Proton11-2 ] && test -x /var/lib/beslintu/proton/current/proton && ! test -e /usr/lib/beslintu/proton \
   && grep -q "proton moved to /var/lib/beslintu/proton" <<<"$OUT" && grep -q "proton GE-Proton11-2 is up to date" <<<"$OUT"; then
  pass "Proton from the old place (/usr) is moved to /var/lib, not downloaded again"
else fail "Proton from the old place (/usr) is moved to /var/lib, not downloaded again"; grep proton <<<"$OUT"; fi
# The update itself moves it too, so programs work before the helper's next run.
mv /var/lib/beslintu/proton /usr/lib/beslintu/proton
dpkg-reconfigure -fnoninteractive beslintu-games >/dev/null 2>&1
check "the games update moves Proton out of /usr at once" bash -c 'test -x /var/lib/beslintu/proton/current/proton && ! test -e /usr/lib/beslintu/proton'
check "Windows programs run with the Proton outside /usr" grep -q '"/var/lib/beslintu/proton/current"' /usr/lib/beslintu/run-windows
OUT=$(HEROIC_REPO=http://127.0.0.1:9/x UMU_REPO=http://127.0.0.1:9/x PROTON_REPO=http://127.0.0.1:9/x $HELPER 2>&1); RC=$?
# The pinned Proton is already here, so only Heroic and umu ask GitHub.
if [ $RC -eq 0 ] && [ "$(grep -c 'no answer from GitHub' <<<"$OUT")" -ge 2 ] && grep -q "proton GE-Proton11-2 is up to date" <<<"$OUT"; then pass "games: exits 0 when GitHub can't be reached"
else fail "games: exits 0 when GitHub can't be reached"; echo "$OUT"; fi
apt-get install -y -qq libglib2.0-bin desktop-file-utils >/dev/null 2>&1
check "Windows programs (.exe, .msi) open with Beslintu's runner" bash -c 'export HOME=$(mktemp -d) XDG_CONFIG_DIRS=/etc/xdg XDG_CURRENT_DESKTOP=ubuntu:GNOME; for t in application/x-msdownload application/x-dosexec application/vnd.microsoft.portable-executable application/x-msi; do gio mime $t | head -1 | grep -q "beslintu-run-windows.desktop" || exit 1; done'
apt-get install -y -qq apparmor >/dev/null 2>&1
check "umu-run has an AppArmor profile allowing user namespaces (like Ubuntu's Steam one)" bash -c 'grep -q "^profile beslintu-umu-run /usr/bin/umu-run flags=(unconfined)" /etc/apparmor.d/beslintu-umu-run && apparmor_parser -Q -K /etc/apparmor.d/beslintu-umu-run'
check "a Windows program marked executable starts with the runner (kernel binfmt entry)" grep -qx ':beslintu-windows:M::MZ::/usr/lib/beslintu/run-windows:' /usr/lib/binfmt.d/beslintu-windows.conf
check "Files shows a Windows program's own icon (thumbnailer) and offers Desktop shortcut and Run in a window" bash -c 'grep -q "^Exec=/usr/lib/beslintu/run-windows --thumbnail %i %o %s" /usr/share/thumbnailers/beslintu-windows.thumbnailer && grep -q "Genvej på skrivebordet" /usr/share/nautilus-python/extensions/beslintu-files.py && grep -q "Kør i et vindue" /usr/share/nautilus-python/extensions/beslintu-files.py && grep -q -- "--window" /usr/share/nautilus-python/extensions/beslintu-files.py'
check "runner's app entry is valid and hidden from the app grid" bash -c 'desktop-file-validate /usr/share/applications/beslintu-run-windows.desktop && grep -qx NoDisplay=true /usr/share/applications/beslintu-run-windows.desktop'
check "disc images (.iso, .cue) open with open-disc, its entry valid and hidden" bash -c 'export HOME=$(mktemp -d) XDG_CONFIG_DIRS=/etc/xdg XDG_CURRENT_DESKTOP=ubuntu:GNOME; test -x /usr/lib/beslintu/open-disc && desktop-file-validate /usr/share/applications/beslintu-open-disc.desktop && grep -qx NoDisplay=true /usr/share/applications/beslintu-open-disc.desktop && for t in application/vnd.efi.iso application/x-cd-image application/x-cue; do gio mime $t | head -1 | grep -q "beslintu-open-disc.desktop" || exit 1; done'
check "Heroic and Steam see Beslintu's Proton" bash -c '[ "$(readlink -f /usr/share/steam/compatibilitytools.d/Beslintu-Proton)" = "$(readlink -f /var/lib/beslintu/proton/current)" ] && test -x /usr/share/steam/compatibilitytools.d/Beslintu-Proton/proton'
check "new Steam game shortcuts are tied to their windows, for every user" bash -c 'test -L /usr/lib/systemd/user/default.target.wants/beslintu-games-shortcuts.path && grep -qx "ExecStart=/usr/lib/beslintu/games/user-setup --shortcuts" /usr/lib/systemd/user/beslintu-games-shortcuts.service && grep -qx "PathChanged=%h/.local/share/applications" /usr/lib/systemd/user/beslintu-games-shortcuts.path'
check "every Windows folder kept at the screen's DPI and the desktop's look, for every user" bash -c 'test -L /usr/lib/systemd/user/timers.target.wants/beslintu-windows-prefs.timer && grep -qx "ExecStart=/usr/lib/beslintu/games/windows-prefs" /usr/lib/systemd/user/beslintu-windows-prefs.service && test -x /usr/lib/beslintu/games/windows-prefs'
check "Windows folders get Wayland-mode DPI and Ubuntu Sans window fonts" python3 -I /tests/windows-prefs.py /usr/lib/beslintu/games/windows-prefs
check "Heroic gets Beslintu's Proton at login when it has no runner" bash -c 'grep -qx "Exec=/usr/lib/beslintu/games/user-setup" /etc/xdg/autostart/beslintu-games-setup.desktop && python3 -I /tests/games-user-setup.py /usr/lib/beslintu/games/user-setup'
OUT=$(python3 /tests/run-windows.py 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "runner: $(grep -c '^PASS' <<<"$OUT") tests (what it runs, app-menu entries, notifications)"
else fail "runner"; grep -A3 '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
check "desktop right-click: Scripts > Run in a window (user-setup links it)" bash -c 'test -x /usr/lib/beslintu/games/run-in-window'
apt-get install -y -qq gjs >/dev/null 2>&1
check "a spinner shows while a Windows program loads (extension, turned on at login)" bash -c 'D=/usr/share/gnome-shell/extensions/windows-starting@beslintu.github.io; test -f $D/extension.js && grep -q "\"50\"" $D/metadata.json && gjs -m /tests/windows-starting.js $D | tail -1 | grep -qx "ALL PASSED" && grep -q "enable_once look-setup-19 windows-starting@beslintu.github.io" /usr/lib/beslintu/look-setup'
OUT=$(python3 /tests/open-disc.py 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "disc images: $(grep -c '^PASS' <<<"$OUT") tests (.cue, raw sectors, mount, cleanup)"
else fail "disc images"; grep -A3 '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
# NVIDIA: a stand-in for the amd64 driver libraries, at the archive's version.
NV=$(apt-cache policy libnvidia-gl-620 | awk '/Candidate:/{print $2}')
check "no NVIDIA libraries wanted without the NVIDIA driver" bash -c '. '$GH'; installed(){ [ "$(dpkg-query -W -f "\${db:Status-Status}" "$1" 2>/dev/null)" = installed ]; }; [ -z "$(games_nvidia_missing)" ]'
mkdir -p /tmp/nv/DEBIAN; printf 'Package: libnvidia-gl-620\nVersion: %s\nArchitecture: amd64\nMulti-Arch: same\nMaintainer: test <t@t>\nDescription: stand-in\n' "$NV" > /tmp/nv/DEBIAN/control
dpkg-deb -b /tmp/nv /tmp/nv.deb >/dev/null && dpkg -i /tmp/nv.deb >/dev/null 2>&1
OUT=$(bash -c 'log(){ echo "$*"; }; installed(){ [ "$(dpkg-query -W -f "\${db:Status-Status}" "$1" 2>/dev/null)" = installed ]; }; TMP=$(mktemp -d); APT=(apt-get -s -y -q); . '$GH'; echo "missing: $(games_nvidia_missing)"; games_nvidia; cat $TMP/nvidia.log' 2>&1)
if grep -qx 'missing: libnvidia-gl-620:i386' <<<"$OUT" && grep -q "^Inst libnvidia-gl-620:i386 ($NV" <<<"$OUT"; then pass "with the NVIDIA 620 driver: its 32-bit libraries are installed, same version"
else fail "NVIDIA 32-bit libraries"; tail -8 <<<"$OUT"; fi
dpkg -r libnvidia-gl-620 >/dev/null 2>&1
# A newer Heroic release (a stand-in package) replaces the installed one.
mkdir -p /tmp/hr/DEBIAN $FAKE_GH/hgl/heroic/v99.0; printf 'Package: heroic\nVersion: 99.0\nArchitecture: amd64\nMaintainer: test <t@t>\nDescription: stand-in\n' > /tmp/hr/DEBIAN/control
dpkg-deb -b /tmp/hr $FAKE_GH/hgl/heroic/v99.0/Heroic-99.0-linux-amd64.deb >/dev/null; echo v99.0 > $FAKE_GH/hgl/heroic/latest
OUT=$(HEROIC_REPO=http://127.0.0.1:$FAKE_PORT/hgl/heroic $HELPER 2>&1)
check "games: a newer Heroic release is installed" bash -c '[ "$(dpkg-query -W -f "\${Version}" heroic)" = 99.0 ]'
OUT=$(HEROIC_REPO=http://127.0.0.1:$FAKE_PORT/hgl/heroic $HELPER 2>&1)
if grep -q 'heroic 99.0 is up to date' <<<"$OUT"; then pass "games: then Heroic is up to date"; else fail "games: then Heroic is up to date"; grep heroic <<<"$OUT"; fi
apt-get remove -y heroic steam-launcher >/dev/null 2>&1
$HELPER >/dev/null 2>&1
check "one terminal in the menu: Steam's xterm is hidden, still runs" bash -c 'dpkg -s xterm >/dev/null && ! test -e /usr/share/applications/debian-xterm.desktop && ! test -e /usr/share/applications/debian-uxterm.desktop && test -x /usr/bin/xterm'
check "games: launchers the user removed (Heroic, Steam) stay removed" bash -c 'for p in heroic steam-launcher; do ! dpkg -s $p 2>/dev/null | grep -q "Status: install ok installed" || exit 1; done'
apt-get remove -y beslintu-games >/dev/null 2>&1
$HELPER >/dev/null 2>&1
check "removing beslintu-games keeps umu-launcher and Proton; it isn't put back" bash -c '! dpkg -s beslintu-games 2>/dev/null | grep -q "Status: install ok installed" && dpkg -s umu-launcher >/dev/null && test -x /var/lib/beslintu/proton/current/proton && ! test -e /usr/lib/beslintu/run-windows'
check "removing beslintu-games shows xterm in the menu again" bash -c '! dpkg -s xterm >/dev/null 2>&1 || test -e /usr/share/applications/debian-xterm.desktop'
check "beslintu-desktop stays installed without beslintu-games" bash -c 'dpkg -s beslintu-desktop | grep -q "Status: install ok installed"'
check "apt still works without beslintu-games" apt-get update -qq
apt-get purge -y beslintu-games >/dev/null 2>&1
check "purged: Beslintu's Proton copy and the runner's settings gone" bash -c '! ls /var/lib/beslintu/proton /var/cache/beslintu/proton /etc/xdg/mimeapps.list /etc/apt/apt.conf.d/52beslintu-games-unattended /etc/apparmor.d/beslintu-umu-run 2>/dev/null'
fi

if dpkg -s beslintu-look >/dev/null 2>&1; then
section "Hardware (beslintu-hardware, spec 013)"
V=/var/lib/beslintu/vendor-apps
check "the helper installed beslintu-hardware on a desktop (once)" bash -c 'dpkg -s beslintu-hardware | grep -q "Status: install ok installed" && test -e '$V'/beslintu-hardware.done'
check "beslintu-desktop doesn't recommend it (laptops must not get it)" bash -c '! dpkg-query -W -f "\${Recommends}\${Depends}" beslintu-desktop | grep -q beslintu-hardware'
check "OpenRGB installed, with its rules for use without root" bash -c 'dpkg -s openrgb && grep -q uaccess /usr/lib/udev/rules.d/60-openrgb.rules'
check "CoolerControl installed from its repo" bash -c 'dpkg -s coolercontrol coolercontrold && apt-cache policy coolercontrol | grep -q apt.coolercontrol.org'
check "CoolerControl's source is the one its setup script writes" bash -c 'grep -qx "Signed-By: /usr/share/keyrings/coolercontrol-archive-keyring.gpg" /etc/apt/sources.list.d/coolercontrol.sources && [ "$(grep -rlE "^[^#]*apt\.coolercontrol\.org" /etc/apt/sources.list.d/ | wc -l)" = 1 ]'
OUT=$(apt-get update 2>&1); RC=$?
if [ $RC -eq 0 ] && ! grep -E '^(E|W):' <<<"$OUT" | grep -qi coolercontrol; then pass "apt update verifies CoolerControl's repo"
else fail "apt update with CoolerControl's repo"; grep -E '^(E|W):' <<<"$OUT"; fi
check "automatic updates take CoolerControl" bash -c 'apt-config dump | grep -qxF "Unattended-Upgrade::Origins-Pattern:: \"origin=CoolerControl\";"'
OUT=$(python3 /tests/hardware.py /usr/lib/beslintu/hardware 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "lights: $(grep -c '^PASS' <<<"$OUT") tests (RAM lighting only on DDR4, profile at login and after sleep)"
else fail "lights"; grep -A2 '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
check "RAM lighting check runs at boot" test -L /etc/systemd/system/multi-user.target.wants/beslintu-ram-rgb.service
check "lights profile starts at login" bash -c 'grep -qx "Exec=/usr/lib/beslintu/hardware/rgb-profile" /etc/xdg/autostart/beslintu-rgb-profile.desktop'
OUT=$(python3 /tests/fans.py /usr/lib/beslintu/hardware/fans 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "fan modes: $(grep -c '^PASS' <<<"$OUT") tests against a fake CoolerControl (curves, token, GPU fan untouched)"
else fail "fan modes"; grep -A2 '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
OUT=$(python3 /tests/case-fans.py /usr/lib/beslintu/hardware 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "case fans (opt-in): $(grep -c '^PASS' <<<"$OUT") tests (driver, key with password 1234, nothing breaks)"
else fail "case fans"; grep -A2 '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
check "fan modes applied at boot" test -L /etc/systemd/system/multi-user.target.wants/beslintu-fans.service
check "the person at the PC switches modes without a password (polkit)" bash -c 'grep -q "<allow_active>yes</allow_active>" /usr/share/polkit-1/actions/org.beslintu.fans.policy && grep -q "exec.path\">/usr/lib/beslintu/hardware/fans<" /usr/share/polkit-1/actions/org.beslintu.fans.policy'
# The real daemon (no fans it can drive in a container): token and status.
coolercontrold >/tmp/ccd.log 2>&1 & CCD=$!
OUT=$(BESLINTU_FANS_WAIT=90 /usr/lib/beslintu/hardware/fans apply 2>&1); RC=$?
if [ $RC -eq 0 ] && python3 -c 'import json,sys; s=json.load(open("/run/beslintu-fans/status.json")); sys.exit(0 if s["ready"] and s["mode"]=="quiet" else 1)' && [ "$(stat -c %a /var/lib/beslintu/fans/token)" = 600 ]; then
  pass "real CoolerControl $(dpkg-query -W -f '${Version}' coolercontrold): token kept root-only, status ready"
else fail "real CoolerControl: fans apply"; echo "$OUT"; cat /run/beslintu-fans/status.json 2>&1; tail -5 /tmp/ccd.log; fi
kill $CCD 2>/dev/null; wait $CCD 2>/dev/null
# The Fans menu: our own extension in Quick Settings; its logic tested with gjs.
FANSX=/usr/share/gnome-shell/extensions/fans@beslintu.github.io
check "Fans menu installed, supports GNOME Shell 50" python3 -c "import json,os,sys; m=json.load(open('$FANSX/metadata.json')); sys.exit(not (m['uuid']=='fans@beslintu.github.io' and '50' in m['shell-version'] and all(os.path.getsize('$FANSX/'+f) for f in ['extension.js','fans.js','icons/fan-symbolic.svg'])))"
apt-get install -y -qq gjs >/dev/null 2>&1
OUT=$(gjs -m /tests/fans-menu.js $FANSX 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "Fans menu logic: $(grep -c '^PASS' <<<"$OUT") gjs tests"
else fail "Fans menu logic"; grep -A2 '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
check "never acpi_enforce_resources=lax" bash -c '! grep -rs acpi_enforce_resources /etc/default/grub /etc/default/grub.d/ /usr/lib/beslintu/'
apt-get remove -y -qq beslintu-hardware >/dev/null 2>&1
$HELPER >/dev/null 2>&1
check "removed by the user: stays removed, CoolerControl and OpenRGB kept" bash -c '! dpkg -s beslintu-hardware 2>/dev/null | grep -q "ok installed" && dpkg -s coolercontrol openrgb'
rm -f $V/beslintu-hardware.done
mkdir -p /tmp/psu-laptop/BAT0 /tmp/psu-mouse/hidpp_battery_0
echo Battery > /tmp/psu-laptop/BAT0/type; echo System > /tmp/psu-laptop/BAT0/scope
echo Battery > /tmp/psu-mouse/hidpp_battery_0/type; echo Device > /tmp/psu-mouse/hidpp_battery_0/scope
BESLINTU_POWER_SUPPLY=/tmp/psu-laptop $HELPER >/dev/null 2>&1
check "a laptop (battery) doesn't get it" bash -c '! dpkg -s beslintu-hardware 2>/dev/null | grep -q "ok installed"'
BESLINTU_POWER_SUPPLY=/tmp/psu-mouse $HELPER >/dev/null 2>&1
check "a desktop with a wireless mouse's battery gets it" bash -c 'dpkg -s beslintu-hardware | grep -q "ok installed"'

fi

if dpkg -s beslintu-look >/dev/null 2>&1; then
section "Handheld (beslintu-handheld, spec 021)"
V=/var/lib/beslintu/vendor-apps
check "this container (not a ROG Ally) didn't get it" bash -c '! dpkg -s beslintu-handheld 2>/dev/null | grep -q "ok installed" && ! test -e '$V'/beslintu-handheld.done'
mkdir -p /tmp/dmi-ally /tmp/dmi-other
echo "ROG Ally RC71L_RC71L" > /tmp/dmi-ally/product_name; echo RC71L > /tmp/dmi-ally/board_name
echo "ThinkPad T14 Gen 3" > /tmp/dmi-other/product_name; echo 21AH > /tmp/dmi-other/board_name
BESLINTU_DMI=/tmp/dmi-other $HELPER >/dev/null 2>&1
check "another laptop doesn't get it" bash -c '! dpkg -s beslintu-handheld 2>/dev/null | grep -q "ok installed"'
BESLINTU_DMI=/tmp/dmi-ally $HELPER >/dev/null 2>&1
check "a ROG Ally gets it (once)" bash -c 'dpkg -s beslintu-handheld | grep -q "ok installed" && test -e '$V'/beslintu-handheld.done'
OUT=$(python3 /tests/handheld.py /usr/lib/beslintu/handheld/handheld 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "helper: $(grep -c '^PASS' <<<"$OUT") tests (limits clamped, fan at full speed by 85 °C, firmware curve back on failure)"
else fail "handheld helper"; grep '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
check "the person at the Ally changes settings without a password (polkit)" bash -c 'grep -q "<allow_active>yes</allow_active>" /usr/share/polkit-1/actions/org.beslintu.handheld.policy && grep -q "exec.path\">/usr/lib/beslintu/handheld/handheld<" /usr/share/polkit-1/actions/org.beslintu.handheld.policy'
check "Manual reapplied at boot (unit enabled under graphical.target, not multi-user: no cycle with power-profiles-daemon; only with asus-armoury)" bash -c 'test -L /etc/systemd/system/graphical.target.wants/beslintu-handheld.service && ! test -e /etc/systemd/system/multi-user.target.wants/beslintu-handheld.service && grep -qx "ConditionPathExists=/sys/class/firmware-attributes/asus-armoury" /usr/lib/systemd/system/beslintu-handheld.service'
# An Ally updated from before: the link under multi-user.target, as debhelper recorded it.
D=/var/lib/systemd/deb-systemd-helper-enabled
rm -f /etc/systemd/system/graphical.target.wants/beslintu-handheld.service "$D/graphical.target.wants/beslintu-handheld.service"
mkdir -p /etc/systemd/system/multi-user.target.wants "$D/multi-user.target.wants"
ln -sf /usr/lib/systemd/system/beslintu-handheld.service /etc/systemd/system/multi-user.target.wants/beslintu-handheld.service
touch "$D/multi-user.target.wants/beslintu-handheld.service"
echo /etc/systemd/system/multi-user.target.wants/beslintu-handheld.service > "$D/beslintu-handheld.service.dsh-also"
dpkg-reconfigure -fnoninteractive beslintu-handheld >/dev/null 2>&1
check "an Ally updated from before: the boot step moves to graphical.target, still enabled" bash -c 'test -L /etc/systemd/system/graphical.target.wants/beslintu-handheld.service && ! test -e /etc/systemd/system/multi-user.target.wants/beslintu-handheld.service'
check "... on charger change (udev) and after sleep" bash -c 'grep -q "beslintu-handheld-reapply.service" /usr/lib/udev/rules.d/90-beslintu-handheld.rules && test -x /usr/lib/systemd/system-sleep/beslintu-handheld && test -e /usr/lib/systemd/system/beslintu-handheld-reapply.service'
HHX=/usr/share/gnome-shell/extensions/handheld@beslintu.github.io
check "Power Mode additions installed, support GNOME Shell 50" python3 -c "import json,os,sys; m=json.load(open('$HHX/metadata.json')); sys.exit(not (m['uuid']=='handheld@beslintu.github.io' and '50' in m['shell-version'] and all(os.path.getsize('$HHX/'+f) for f in ['extension.js','menu.js','game.js'])))"
OUT=$(gjs -m /tests/handheld-game.js $HHX 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "controller: which windows count as a game (gjs)"; else fail "controller: which windows count as a game (gjs)"; grep FAIL <<<"$OUT"; fi
OUT=$(gjs -m /tests/handheld-menu.js $HHX 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "Power Mode additions: what the menu shows and runs (gjs)"; else fail "Power Mode additions: what the menu shows and runs (gjs)"; grep FAIL <<<"$OUT"; fi
rm -rf /tmp/u; mkdir -p /tmp/u /tmp/ks
printf '#!/bin/sh\ncase $1 in get) cat /tmp/ks/$3;; set) printf %%s "$4" > /tmp/ks/$3;; esac\n' > /tmp/ks/gsettings; chmod +x /tmp/ks/gsettings
printf "%s" "['x@y']" > /tmp/ks/enabled-extensions; printf "%s" "@as []" > /tmp/ks/favorite-apps; printf "%s" "@as []" > /tmp/ks/custom-keybindings
HOME=/tmp/u PATH=/tmp/ks:$PATH /usr/lib/beslintu/look-setup
check "look login script turns the Power Mode additions on where beslintu-handheld is installed" grep -q "'handheld@beslintu.github.io'" /tmp/ks/enabled-extensions
check "look login script: the Armoury Crate button (XF86Launch1) opens or closes Ally Control Center" bash -c "grep -q beslintu-ally-control-center /tmp/ks/custom-keybindings && grep -qx 'ally-control-center --toggle' /tmp/ks/command && grep -qx XF86Launch1 /tmp/ks/binding"
printf "%s" "['x@y']" > /tmp/ks/enabled-extensions; HOME=/tmp/u PATH=/tmp/ks:$PATH /usr/lib/beslintu/look-setup
check "look login script: the Power Mode additions turned off stay off" grep -qx "\['x@y'\]" /tmp/ks/enabled-extensions
rm -rf /tmp/u /tmp/ks
ACC=/usr/lib/beslintu/handheld/ally-control-center
OUT=$(gjs -m /tests/ally-control-center.js $ACC 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "Ally Control Center: what the page shows and runs (gjs)"; else fail "Ally Control Center: what the page shows and runs (gjs)"; grep FAIL <<<"$OUT"; fi
check "Ally Control Center in Show Apps, with its icon" bash -c 'desktop-file-validate /usr/share/applications/org.beslintu.AllyControlCenter.desktop && grep -qx "Exec=ally-control-center" /usr/share/applications/org.beslintu.AllyControlCenter.desktop && test -x /usr/bin/ally-control-center && test -s /usr/share/icons/hicolor/scalable/apps/org.beslintu.AllyControlCenter.svg'
check "Ally Control Center's libraries are there (GTK 4, libadwaita)" gjs -c "imports.gi.versions.Gtk = '4.0'; imports.gi.versions.Adw = '1'; imports.gi.Gtk; imports.gi.Adw; imports.gi.PangoCairo"
# No GNOME Shell in this container, so its keybinding schema is missing: read the override.
check "the Command Center button (XF86Launch7) opens Quick Settings, Super+S still does" bash -c "grep -A1 -x '\\[org.gnome.shell.keybindings\\]' /usr/share/glib-2.0/schemas/92_beslintu-handheld.gschema.override | grep -qx \"toggle-quick-settings = \\['<Super>s', 'XF86Launch7'\\]\""
check "status works here without the driver: unavailable" bash -c '/usr/lib/beslintu/handheld/handheld status | grep -q "\"available\": false"'
check "removing it leaves Manual first (firmware fan curve back)" grep -q "handheld manual off" /var/lib/dpkg/info/beslintu-handheld.prerm
# Spec 024: the controller works the desktop on an Ally.
OUT=$(python3 /tests/controller.py /usr/lib/beslintu/handheld/controller 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "controller helper: the table, the mode rule, the pad pick"; else fail "controller helper: the table, the mode rule, the pad pick"; grep '^FAIL' <<<"$OUT"; fi
check "controller helper's libraries are there (evdev, GLib)" python3 -c "import evdev; from gi.repository import GLib, Gio"
check "controller helper starts at login and exits at once here (not an Ally)" bash -c 'desktop-file-validate /etc/xdg/autostart/beslintu-controller.desktop && grep -qx "Exec=/usr/lib/beslintu/handheld/controller" /etc/xdg/autostart/beslintu-controller.desktop && timeout 5 /usr/lib/beslintu/handheld/controller'
check "uinput is the Ally user's (uaccess, only on an Ally, before seat-late)" grep -q 'KERNEL=="uinput".*ATTR{\[dmi/id\]product_name}=="ROG Ally\*".*TAG+="uaccess"' /usr/lib/udev/rules.d/70-beslintu-handheld-uinput.rules
# GNOME 50's gnome-session skips autostart entries with a phase (it no longer
# runs session services); the controller helper never started on the Ally.
check "no Beslintu autostart entry is skipped by GNOME 50 (no X-GNOME-Autostart-Phase)" bash -c '! grep -l "^X-GNOME-Autostart-Phase=" /etc/xdg/autostart/beslintu-*.desktop'
check "controller mode setting: auto by default" bash -c 'test "$(gsettings get org.beslintu.handheld controller-mode)" = "'"'auto'"'"'
apt-get remove -y -qq beslintu-handheld >/dev/null 2>&1
BESLINTU_DMI=/tmp/dmi-ally $HELPER >/dev/null 2>&1
check "removed by the user: stays removed" bash -c '! dpkg -s beslintu-handheld 2>/dev/null | grep -q "ok installed" && ! test -e /usr/lib/beslintu/handheld/handheld && ! test -e /usr/lib/beslintu/handheld/controller && ! test -e /usr/share/applications/org.beslintu.AllyControlCenter.desktop && ! test -e '$HHX
fi

# Crash dumps hold back RAM: purged once, with their GRUB setting.
if apt-get install -y -qq kdump-tools >/dev/null 2>&1; then
  rm -f /var/lib/beslintu/vendor-apps/kdump-tools.done
  $HELPER >/dev/null 2>&1
  check "kdump-tools purged once, crashkernel setting gone" bash -c '! dpkg -s kdump-tools 2>/dev/null | grep -q "ok installed" && ! test -e /etc/default/grub.d/kdump-tools.cfg && test -e /var/lib/beslintu/vendor-apps/kdump-tools.done'
  apt-get install -y -qq kdump-tools >/dev/null 2>&1; $HELPER >/dev/null 2>&1
  check "kdump-tools installed again by hand stays" bash -c 'dpkg -s kdump-tools | grep -q "ok installed"'
  apt-get purge -y -qq kdump-tools >/dev/null 2>&1
else fail "could not install kdump-tools to test its removal"; fi
apt-get remove -y beslintu-apps >/dev/null 2>&1
check "removing beslintu-apps keeps the apps" bash -c 'for a in brave-browser anydesk discord parsec; do dpkg -s $a | grep -q "Status: install ok installed" || exit 1; done; test -x /usr/bin/brave-browser -a -x /usr/bin/anydesk -a -x /usr/bin/discord -a -x /usr/bin/parsecd'
OUT=$(apt-get update 2>&1); RC=$?
if [ $RC -eq 0 ] && ! grep -E '^(E|W):' <<<"$OUT" | grep -qE 'brave|anydesk' && grep -q brave-browser-apt-release <<<"$OUT"; then
  pass "apt still updates Brave and AnyDesk after removal"; else fail "apt still updates Brave and AnyDesk after removal"; grep -E '^(E|W):' <<<"$OUT"; fi
apt-get remove -y parsec >/dev/null 2>&1
apt-get install -y beslintu-desktop >/dev/null 2>&1
$HELPER >/dev/null 2>&1
check "updater: an app the user removed stays removed" bash -c '! dpkg -s parsec 2>/dev/null | grep -q "Status: install ok installed"'
fi

if dpkg -s beslintu-look >/dev/null 2>&1; then
section "Look (beslintu-look)"
D2P=/usr/share/gnome-shell/extensions/dash-to-panel@jderose9.github.com
LOOK_OVR=/usr/share/glib-2.0/schemas/91_beslintu-look.gschema.override
check "beslintu-desktop brings the look" dpkg -s beslintu-look
check "Dash to Panel installed system-wide" bash -c "grep -q '\"uuid\": \"dash-to-panel@jderose9.github.com\"' $D2P/metadata.json && test -s $D2P/extension.js"
check "Dash to Panel uses the system schema (so Beslintu's defaults apply)" bash -c "! test -e $D2P/schemas && test -s /usr/share/glib-2.0/schemas/org.gnome.shell.extensions.dash-to-panel.gschema.xml"
check "wallpaper and lock screen are JPEG images" bash -c 'for f in /usr/share/backgrounds/beslintu/beslintu-eclipse.jpg /usr/share/backgrounds/beslintu/beslintu-eclipse-lock.jpg; do [ "$(head -c3 $f | od -An -tx1 | tr -d " ")" = ffd8ff ] || exit 1; done'
# The defaults as GNOME reads them: compile the schemas present plus ours.
apt-get install -y -qq libglib2.0-bin gsettings-desktop-schemas >/dev/null 2>&1
rm -rf /tmp/schemas; mkdir /tmp/schemas; cp /usr/share/glib-2.0/schemas/*.xml /usr/share/glib-2.0/schemas/*.override /tmp/schemas/ 2>/dev/null
# Software Updater's notifier isn't installed here; its settings list is enough.
(cd /tmp && apt-get download -qq update-notifier >/dev/null 2>&1 && dpkg-deb --fsys-tarfile update-notifier_*.deb | tar -xO ./usr/share/glib-2.0/schemas/com.ubuntu.update-notifier.gschema.xml > /tmp/schemas/com.ubuntu.update-notifier.gschema.xml)
glib-compile-schemas /tmp/schemas 2>/dev/null
gs(){ GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get "$@" 2>/dev/null; }
if [ -e /usr/share/glib-2.0/schemas/90_beslintu-base.gschema.override ]; then
check "Software Updater never opens by itself for normal updates" bash -c '[ "$(GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get com.ubuntu.update-notifier regular-auto-launch-interval)" = 36500 ] && [ "$(GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get com.ubuntu.update-notifier hide-reboot-notification)" = false ]'
fi

check "default theme: dark, red accent, Yaru-red-dark" bash -c '[ "$(GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get org.gnome.desktop.interface gtk-theme)" = "'"'Yaru-red-dark'"'" ] && [ "$(GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get org.gnome.desktop.interface color-scheme)" = "'"'prefer-dark'"'" ]'
# The desktop Trash (Ubuntu turns it off) with Beslintu's bin: a small icon
# theme on top of Yaru-red-dark. Ubuntu's desktop icons aren't installed here,
# so the Trash setting is read from the override.
check "icons: Beslintu's theme on top of Yaru-red-dark is the default" bash -c '[ "$(GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get org.gnome.desktop.interface icon-theme)" = "'"'Beslintu'"'" ] && grep -qx "Inherits=Yaru-red-dark,Yaru-dark,Humanity,hicolor" /usr/share/icons/Beslintu/index.theme'
check "icons: the Trash, empty and full, are Beslintu's own" bash -c 'for n in places/user-trash status/user-trash-full; do grep -q "<svg" /usr/share/icons/Beslintu/scalable/$n.svg || exit 1; done; for d in $(sed -n "s/^Directories=//p" /usr/share/icons/Beslintu/index.theme | tr , " "); do test -d /usr/share/icons/Beslintu/$d || exit 1; done'
check "desktop Trash shown (Ubuntu hides it), in both sessions" bash -c "for sec in 'org.gnome.shell.extensions.ding' 'org.gnome.shell.extensions.ding:ubuntu'; do grep -A2 -xF \"[\$sec]\" $LOOK_OVR | grep -qx 'show-trash = true' || exit 1; done"
# Spec 023: a finger held still on Ubuntu's desktop icons opens their menu.
# They aren't installed here: the test runs on their real files, unpacked.
apt-get install -y -qq gir1.2-gtk-3.0 >/dev/null 2>&1
rm -rf /tmp/ding; mkdir -p /tmp/ding
(cd /tmp/ding && apt-get download -qq gnome-shell-ubuntu-extensions >/dev/null 2>&1 && dpkg-deb -x gnome-shell-ubuntu-extensions_*.deb root)
DING=/tmp/ding/root/usr/share/gnome-shell/extensions/ding@rastersoft.com
OUT=$(bash /tests/ding-touch.sh /usr/lib/beslintu/ding-touch /usr/share/beslintu/ding-touch $DING 2>&1); RC=$?
if [ $RC -eq 0 ] && [ -d $DING ]; then pass "desktop icons, hold for the menu: $(grep -c '^PASS' <<<"$OUT") tests on Ubuntu's current DING (fits, idempotent, an update it doesn't fit left alone, removal exact)"
else fail "desktop icons, hold for the menu"; grep '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
check "desktop icons patched again after each Ubuntu update of them (trigger), put back on removal" bash -c "grep -qx 'interest-noawait /usr/share/gnome-shell/extensions/ding@rastersoft.com' /var/lib/dpkg/info/beslintu-look.triggers && grep -q 'ding-touch ||' /var/lib/dpkg/info/beslintu-look.postinst && grep -q 'ding-touch --remove' /var/lib/dpkg/info/beslintu-look.prerm"
rm -rf /tmp/ding
check "default wallpaper is Beslintu's" grep -qx "'file:///usr/share/backgrounds/beslintu/beslintu-eclipse.jpg'" <<<"$(gs org.gnome.desktop.background picture-uri)"
check "default lock screen is Beslintu's" grep -qx "'file:///usr/share/backgrounds/beslintu/beslintu-eclipse-lock.jpg'" <<<"$(gs org.gnome.desktop.screensaver picture-uri)"
check "panel: black, 55% opaque" bash -c '[ "$(GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get org.gnome.shell.extensions.dash-to-panel trans-bg-color)" = "'"'#000000'"'" ]'
check "Dash to Panel on and Ubuntu's dock off by default" bash -c "grep -q \"enabled-extensions = \[ 'dash-to-panel@jderose9.github.com'\" $LOOK_OVR && grep -qx \"disabled-extensions = \[ 'ubuntu-dock@ubuntu.com' \]\" $LOOK_OVR"
check "the :ubuntu session gets the same theme and wallpaper" bash -c "grep -A2 -x '\[org.gnome.desktop.interface:ubuntu\]' $LOOK_OVR | grep -q Yaru-red-dark && grep -A1 -x '\[org.gnome.desktop.background:ubuntu\]' $LOOK_OVR | grep -q beslintu-eclipse"
check "default wallpaper has no name on it (the lock screen's picture)" cmp -s /usr/share/backgrounds/beslintu/beslintu-eclipse.jpg /usr/share/backgrounds/beslintu/beslintu-eclipse-lock.jpg
check "Windows shortcuts: Super+E Files, Super+I Settings, Super+Shift+S screenshot" bash -c "grep -A2 -x '\[org.gnome.settings-daemon.plugins.media-keys\]' $LOOK_OVR | grep -qx \"home = \['<Super>e'\]\" && grep -A2 -x '\[org.gnome.settings-daemon.plugins.media-keys\]' $LOOK_OVR | grep -qx \"control-center = \['<Super>i'\]\" && [ \"\$(GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get org.gnome.shell.keybindings show-screenshot-ui 2>/dev/null || grep -A2 -x '\[org.gnome.shell.keybindings\]' $LOOK_OVR | sed -n 's/^show-screenshot-ui = //p')\" = \"['Print', '<Super><Shift>s']\" ]"
check "Super+I taken from the bar's hide toggle; notifications on Super+M, Super+V free" bash -c "[ \"\$(GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get org.gnome.shell.extensions.dash-to-panel intellihide-key-toggle)\" = '@as []' ] && grep -A3 -x '\[org.gnome.shell.keybindings\]' $LOOK_OVR | grep -qx \"toggle-message-tray = \['<Super>m'\]\""
# Files right-click actions (spec 017).
check "Files actions installed: Copy path, Open as administrator, Make picture smaller" bash -c "python3 -m py_compile /usr/share/nautilus-python/extensions/beslintu-files.py && grep -q 'Kopiér sti' /usr/share/nautilus-python/extensions/beslintu-files.py && test -x /usr/lib/beslintu/shrink-picture"
apt-get install -y -qq python3-gi gir1.2-gdkpixbuf-2.0 >/dev/null 2>&1
OUT=$(python3 /tests/shrink-picture.py /usr/lib/beslintu/shrink-picture 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "Make picture smaller: $(grep -c '^PASS' <<<"$OUT") tests"
else fail "Make picture smaller"; grep '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
# Login script, with a gsettings stub that keeps one file per key.
rm -rf /tmp/u /tmp/ks; mkdir -p /tmp/u /tmp/ks
printf '#!/bin/sh\ncase $1 in get) cat /tmp/ks/$3;; set) printf %%s "$4" > /tmp/ks/$3;; esac\n' > /tmp/ks/gsettings; chmod +x /tmp/ks/gsettings
look(){ HOME=/tmp/u PATH=/tmp/ks:$PATH /usr/lib/beslintu/look-setup; }
# The Fans menu (beslintu-hardware, desktops) is set aside so the lists below
# stay exact; it is checked on its own after GSConnect.
FANSX=/usr/share/gnome-shell/extensions/fans@beslintu.github.io
rm -rf /tmp/fans-ext; [ -d $FANSX ] && mv $FANSX /tmp/fans-ext
printf "%s" "['ubuntu-desktop-bootstrap_ubuntu-desktop-bootstrap.desktop', 'brave-browser.desktop', 'thunderbird_thunderbird.desktop', 'org.gnome.Nautilus.desktop', 'my-own.desktop', 'org.gnome.Yelp.desktop']" > /tmp/ks/favorite-apps
printf "%s" "['dash-to-panel@jderose9.github.com', 'my-ext@example.org']" > /tmp/ks/enabled-extensions
printf "%s" "@as []" > /tmp/ks/custom-keybindings
look
check "look login script: Ctrl+Shift+Esc opens the Task Manager" bash -c "grep -qx \"\['/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/beslintu-task-manager/'\]\" /tmp/ks/custom-keybindings && grep -qx '<Primary><Shift>Escape' /tmp/ks/binding && grep -qx resources /tmp/ks/command"
check "look login script: stock apps out, own pins kept, BESTV added" grep -qx "\['brave-browser.desktop', 'org.gnome.Nautilus.desktop', 'my-own.desktop', 'bestv.desktop'\]" /tmp/ks/favorite-apps
check "look login script: status card and keyboard added to the user's extensions" grep -qx "\['dash-to-panel@jderose9.github.com', 'my-ext@example.org', 'status-card@beslintu.github.io', 'gjsosk@vishram1123.com', 'volume-boost@beslintu.github.io', 'keep-awake@beslintu.github.io', 'quick-menu@beslintu.github.io', 'full-names@beslintu.github.io', 'clipboard@beslintu.github.io', 'living-wallpaper@beslintu.github.io', 'desktop-items@beslintu.github.io'\]" /tmp/ks/enabled-extensions
printf "%s" "['org.gnome.Yelp.desktop']" > /tmp/ks/favorite-apps
printf "%s" "['dash-to-panel@jderose9.github.com']" > /tmp/ks/enabled-extensions
look
check "look login script: runs only once per user (a card turned off stays off)" bash -c "grep -qx \"\['org.gnome.Yelp.desktop'\]\" /tmp/ks/favorite-apps && grep -qx \"\['dash-to-panel@jderose9.github.com'\]\" /tmp/ks/enabled-extensions"
rm -rf /tmp/u; mkdir -p /tmp/u
printf "%s" "['status-card@beslintu.github.io', 'x@y']" > /tmp/ks/enabled-extensions; printf "%s" "@as []" > /tmp/ks/favorite-apps
printf "%s" "['/my/own/']" > /tmp/ks/custom-keybindings; printf "%s" "'<Primary><Shift>Escape'" > /tmp/ks/binding
look
check "look login script: a user's own Ctrl+Shift+Esc is kept" grep -qx "\['/my/own/'\]" /tmp/ks/custom-keybindings
check "look login script: the card isn't added twice, the keyboard is; empty dock gets BESTV" bash -c "grep -qx \"\['status-card@beslintu.github.io', 'x@y', 'gjsosk@vishram1123.com', 'volume-boost@beslintu.github.io', 'keep-awake@beslintu.github.io', 'quick-menu@beslintu.github.io', 'full-names@beslintu.github.io', 'clipboard@beslintu.github.io', 'living-wallpaper@beslintu.github.io', 'desktop-items@beslintu.github.io'\]\" /tmp/ks/enabled-extensions && grep -qx \"\['bestv.desktop'\]\" /tmp/ks/favorite-apps"
GSC=/usr/share/gnome-shell/extensions/gsconnect@andyholmes.github.io
if [ ! -e $GSC ]; then
  mkdir -p $GSC; printf "%s" "['x@y']" > /tmp/ks/enabled-extensions; look
  check "look login script: GSConnect (phone link) turned on once it's installed" grep -qx "\['x@y', 'gsconnect@andyholmes.github.io'\]" /tmp/ks/enabled-extensions
  printf "%s" "['x@y']" > /tmp/ks/enabled-extensions; look
  check "look login script: GSConnect turned off stays off" grep -qx "\['x@y'\]" /tmp/ks/enabled-extensions
  rmdir $GSC
fi
# Fans menu: turned on once where beslintu-hardware put it (an empty stand-in
# folder where it isn't installed); turned off stays off.
if [ -d /tmp/fans-ext ]; then mv /tmp/fans-ext $FANSX; FANS_FAKE=; else mkdir -p $FANSX; FANS_FAKE=1; fi
printf "%s" "['x@y']" > /tmp/ks/enabled-extensions; look
check "look login script turns the Fans menu on where beslintu-hardware is installed" grep -q "'fans@beslintu.github.io'" /tmp/ks/enabled-extensions
printf "%s" "['x@y']" > /tmp/ks/enabled-extensions; look
check "look login script: the Fans menu turned off stays off" grep -qx "\['x@y'\]" /tmp/ks/enabled-extensions
[ -n "$FANS_FAKE" ] && rmdir $FANSX
# New Document in Files: templates put in the user's templates folder once each.
# lowriter & co. are stand-ins: LibreOffice's documents come once it is there.
TPL=/usr/share/beslintu/templates
check "templates are real Word, Excel and PowerPoint files, the text one is empty" python3 -c "
import os, zipfile
for f, part in (('word.docx', 'word/document.xml'), ('excel.xlsx', 'xl/workbook.xml'), ('powerpoint.pptx', 'ppt/presentation.xml')):
    assert zipfile.ZipFile('$TPL/' + f).read(part)
assert os.path.getsize('$TPL/text.txt') == 0"
newuser(){ rm -rf /tmp/u; mkdir -p /tmp/u/.config; [ -z "$1" ] || echo "XDG_TEMPLATES_DIR=\"$1\"" > /tmp/u/.config/user-dirs.dirs; }
files(){ [ "$(ls -1 "$1" 2>/dev/null | LC_ALL=C sort | paste -sd'|')" = "$2" ]; }
newuser '$HOME/Templates'; look
check "look login script: text template for a user without a templates folder yet" files /tmp/u/Templates "Text document.txt"
for a in lowriter localc loimpress; do printf '#!/bin/sh\n' > /tmp/ks/$a; chmod +x /tmp/ks/$a; done
rm -f "/tmp/u/Templates/Text document.txt"; echo mine > "/tmp/u/Templates/Word document.docx"; look
check "look login script: Office templates once LibreOffice is there, a deleted one stays gone" files /tmp/u/Templates "Excel spreadsheet.xlsx|PowerPoint presentation.pptx|Word document.docx"
check "look login script: a user's own template isn't overwritten" grep -qx mine "/tmp/u/Templates/Word document.docx"
rm -rf /tmp/u/Templates; look
check "look login script: a templates folder deleted later stays gone" test ! -e /tmp/u/Templates
newuser '$HOME/Skabeloner'; LANG=da_DK.UTF-8 look
check "look login script: Danish names in the user's own templates folder" files /tmp/u/Skabeloner "Excel-regneark.xlsx|PowerPoint-præsentation.pptx|Tekstdokument.txt|Word-dokument.docx"
newuser '$HOME/'; LANG=da_DK.UTF-8 look
check "look login script: templates folder made again where there is none, never the home folder" bash -c 'test -f /tmp/u/Skabeloner/Tekstdokument.txt && ! ls /tmp/u/*.* 2>/dev/null && grep -qx "XDG_TEMPLATES_DIR=\"\$HOME/Skabeloner\"" /tmp/u/.config/user-dirs.dirs'
rm -f /tmp/ks/lowriter /tmp/ks/localc /tmp/ks/loimpress
# The status card: our own extension, on by default; its logic tested with gjs.
CARD=/usr/share/gnome-shell/extensions/status-card@beslintu.github.io
check "status card installed system-wide" bash -c "test -s $CARD/extension.js && test -s $CARD/card.js && test -s $CARD/stylesheet.css"
check "status card supports GNOME Shell 50" python3 -c "import json,sys; m=json.load(open('$CARD/metadata.json')); sys.exit(not (m['uuid']=='status-card@beslintu.github.io' and '50' in m['shell-version']))"
check "status card, keyboard, Volume boost, clipboard history, living wallpaper and desktop items on by default" bash -c "grep -qx \"enabled-extensions = \[ 'dash-to-panel@jderose9.github.com', 'status-card@beslintu.github.io', 'gjsosk@vishram1123.com', 'volume-boost@beslintu.github.io', 'keep-awake@beslintu.github.io', 'quick-menu@beslintu.github.io', 'full-names@beslintu.github.io', 'clipboard@beslintu.github.io', 'living-wallpaper@beslintu.github.io', 'desktop-items@beslintu.github.io' \]\" $LOOK_OVR"
apt-get install -y -qq gjs >/dev/null 2>&1
OUT=$(gjs -m /tests/status-card.js $CARD 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "status card logic: $(grep -c '^PASS' <<<"$OUT") gjs tests"
else fail "status card logic"; grep -A2 '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
# Clipboard history (spec 018): our own extension, on by default; logic tested with gjs.
CLIP=/usr/share/gnome-shell/extensions/clipboard@beslintu.github.io
check "clipboard history installed for GNOME Shell 50" python3 -c "import json,os,sys; m=json.load(open('$CLIP/metadata.json')); sys.exit(not (m['uuid']=='clipboard@beslintu.github.io' and '50' in m['shell-version'] and os.path.getsize('$CLIP/extension.js') and os.path.getsize('$CLIP/history.js')))"
check "clipboard history keeps nothing on disk" bash -c "! grep -qE 'Gio.File|replace_contents|GLib.file_set' $CLIP/*.js"
OUT=$(gjs -m /tests/clipboard.js $CLIP 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "clipboard history logic: $(grep -c '^PASS' <<<"$OUT") gjs tests"
else fail "clipboard history logic"; grep -A2 '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
# Living wallpaper (spec 020): our own extension, on by default, desktop only;
# its logic tested with gjs, the drawing by tests/headless-shell/run wallpaper.
DI=/usr/share/gnome-shell/extensions/desktop-items@beslintu.github.io
check "desktop items installed for GNOME Shell 50, schema in the system schemas" python3 -c "import json,os,sys; m=json.load(open('$DI/metadata.json')); sys.exit(not (m['uuid']=='desktop-items@beslintu.github.io' and '50' in m['shell-version'] and os.path.getsize('$DI/extension.js') and os.path.getsize('$DI/items.js') and not os.path.exists('$DI/schemas') and os.path.getsize('/usr/share/glib-2.0/schemas/org.gnome.shell.extensions.beslintu-desktop.gschema.xml')))"
check "desktop items: shown by default, Super+Shift+D" bash -c "[ \"\$(GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get org.gnome.shell.extensions.beslintu-desktop items-hidden)\" = false ] && [ \"\$(GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get org.gnome.shell.extensions.beslintu-desktop toggle-items)\" = \"['<Super><Shift>d']\" ]"
check "desktop items: Super+Shift+D not bound to anything else" bash -c "! GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings list-recursively | grep -v '^org.gnome.shell.extensions.beslintu-desktop ' | grep -qi \"'<Super><Shift>d'\|'<Shift><Super>d'\""
OUT=$(gjs -m /tests/desktop-items.js $DI 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "desktop items logic: $(grep -c '^PASS' <<<"$OUT") gjs tests"
else fail "desktop items logic"; grep -A2 '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi

LIVE=/usr/share/gnome-shell/extensions/living-wallpaper@beslintu.github.io
check "living wallpaper installed for GNOME Shell 50, desktop session only" python3 -c "import json,os,sys; m=json.load(open('$LIVE/metadata.json')); sys.exit(not (m['uuid']=='living-wallpaper@beslintu.github.io' and '50' in m['shell-version'] and m.get('session-modes', ['user']) == ['user'] and all(os.path.getsize('$LIVE/'+f) for f in ('extension.js', 'motion.js', 'corona.png', 'corona.json', 'stars.png', 'stars.json', 'streak.png', 'ship.png', 'nova.png', 'hole.png'))))"
OUT=$(gjs -m /tests/living-wallpaper.js $LIVE 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "living wallpaper logic: $(grep -c '^PASS' <<<"$OUT") gjs tests"
else fail "living wallpaper logic"; grep -A2 '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
# Power use on the card (spec 012): the root meter service, tested on fake /sys trees.
check "power meter starts at boot, writes for the card" bash -c "test -x /usr/lib/beslintu/power && test -L /etc/systemd/system/multi-user.target.wants/beslintu-power.service && grep -qx 'RuntimeDirectory=beslintu-power' /usr/lib/systemd/system/beslintu-power.service"
OUT=$(timeout 120 bash /tests/power-meter.sh /usr/lib/beslintu/power 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "power meter: $(grep -c '^PASS' <<<"$OUT") fake-sensor tests"
else fail "power meter"; grep -A2 '^FAIL' <<<"$OUT"; tail -3 <<<"$OUT"; fi
check "Beslintu Updater in the app grid" bash -c 'grep -qx "Exec=/usr/lib/beslintu/updater/updater" /usr/share/applications/org.beslintu.Updater.desktop && grep -q "^Keywords=.*software updater" /usr/share/applications/org.beslintu.Updater.desktop && test -x /usr/lib/beslintu/updater/updater'
OUT=$(python3 /tests/updater.py /usr/lib/beslintu/updater 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "Beslintu Updater window logic: $(grep -c '^PASS' <<<"$OUT") checks"
else fail "Beslintu Updater window logic"; grep FAIL -A2 <<<"$OUT"; fi
check "Software Updater's entry put aside (one updater in the grid)" bash -c '[ "$(dpkg-divert --listpackage /usr/share/applications/update-manager.desktop)" = beslintu-look ] && ! test -e /usr/share/applications/update-manager.desktop'
# Clearer names in Show Apps (spec 015): logic through GIO, then the real install.
apt-get install -y -qq python3-gi desktop-file-utils >/dev/null 2>&1
OUT=$(python3 /tests/app-names.py /usr/lib/beslintu/app-names 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "app names: $(grep -c '^PASS' <<<"$OUT") checks"
else fail "app names"; grep -A2 FAIL <<<"$OUT"; tail -3 <<<"$OUT"; fi
NAMES=/usr/share/ubuntu/applications
apt-get install -y -qq baobab >/dev/null 2>&1
check "an app installed later gets its clearer name (dpkg trigger)" grep -qx "Name=What's Using Disk Space" $NAMES/org.gnome.baobab.desktop
check "its menu copy is a valid entry, the original unchanged" bash -c "desktop-file-validate $NAMES/org.gnome.baobab.desktop && [ -z \"\$(dpkg --verify baobab | grep applications)\" ]"
apt-get purge -y -qq baobab >/dev/null 2>&1
check "the copy goes when its app is removed" test ! -e $NAMES/org.gnome.baobab.desktop
check "app names follow snaps too" bash -c 'test -L /etc/systemd/system/paths.target.wants/beslintu-app-names.path && grep -qx PathChanged=/var/lib/snapd/desktop/applications /usr/lib/systemd/system/beslintu-app-names.path'
if [ -d /usr/share/doc/coolercontrol ] && [ -d /usr/share/doc/openrgb ]; then
check "lights and fans apps renamed" bash -c "grep -qx 'Name=Lights (OpenRGB)' $NAMES/org.openrgb.OpenRGB.desktop && grep -qx 'Name=Fans (CoolerControl)' $NAMES/org.coolercontrol.CoolerControl.desktop"
fi
rm -f /tmp/u/.local/state/beslintu/look-setup-8; printf "%s" "['System', 'Utilities', 'MyOwn']" > /tmp/ks/folder-children; look
check "look login script: System Tools folder instead of System and Utilities, own folders kept" bash -c "grep -qx \"\['MyOwn', 'Beslintu-System-Tools'\]\" /tmp/ks/folder-children && grep -q org.gnome.Logs.desktop /tmp/ks/apps && test -s /usr/share/desktop-directories/Beslintu-System-Tools.directory"
printf "%s" "['MyOwn']" > /tmp/ks/folder-children; look
check "look login script: a removed System Tools folder stays gone" grep -qx "\['MyOwn'\]" /tmp/ks/folder-children
# Spec 023: one tap opens things (Files and the desktop) on a touchscreen PC.
# A udevadm stub says whether there is one; container has none of its own.
printf '#!/bin/sh\n[ -e /tmp/ks/touch ] && echo E: ID_INPUT_TOUCHSCREEN=1\necho E: ID_INPUT_KEY=1\n' > /tmp/ks/udevadm; chmod +x /tmp/ks/udevadm
rm -f /tmp/ks/click-policy; look
check "look login script: no touchscreen, Files' click setting untouched" test ! -e /tmp/ks/click-policy
: > /tmp/ks/touch; look
check "look login script: touchscreen, one tap opens things (Files and desktop)" grep -qx "'single'" /tmp/ks/click-policy
printf "%s" "'double'" > /tmp/ks/click-policy; look
check "look login script: double-click chosen later stays" grep -qx "'double'" /tmp/ks/click-policy
rm -f /tmp/ks/touch /tmp/ks/udevadm
# Decision 0062: users still on Beslintu's old icon theme get Beslintu's (the
# Trash's bin), once; another theme someone picked is kept.
rm -f /tmp/u/.local/state/beslintu/look-setup-17; printf "%s" "'Yaru-red-dark'" > /tmp/ks/icon-theme; look
check "look login script: old Yaru-red-dark icons become Beslintu's, once" grep -qx "'Beslintu'" /tmp/ks/icon-theme
printf "%s" "'Yaru-red-dark'" > /tmp/ks/icon-theme; look
check "look login script: Yaru-red-dark chosen again later stays" grep -qx "'Yaru-red-dark'" /tmp/ks/icon-theme
rm -rf /tmp/u2; mkdir -p /tmp/u2; printf "%s" "'Papirus'" > /tmp/ks/icon-theme; HOME=/tmp/u2 PATH=/tmp/ks:$PATH /usr/lib/beslintu/look-setup
check "look login script: another icon theme someone picked is kept" grep -qx "'Papirus'" /tmp/ks/icon-theme
rm -rf /tmp/u2 /tmp/ks/icon-theme
check "look login script starts at login" grep -qx 'Exec=/usr/lib/beslintu/look-setup' /etc/xdg/autostart/beslintu-look-setup.desktop
# TV colour (spec 007): full range on TVs that can show it; logic tested with gjs.
TVC=/usr/lib/beslintu/tv-colour
check "TV colour service installed, starts at login in GNOME" bash -c "test -x $TVC/tv-colour && test -s $TVC/main.js && test -s $TVC/edid.js && grep -qx 'Exec=$TVC/tv-colour' /etc/xdg/autostart/beslintu-tv-colour.desktop && grep -qx 'OnlyShowIn=GNOME;' /etc/xdg/autostart/beslintu-tv-colour.desktop"
check "TV colour has an app entry (needed for its notification buttons), hidden from Show Apps" bash -c "grep -qx 'NoDisplay=true' /usr/share/applications/org.beslintu.TvColour.desktop && grep -qx 'Exec=$TVC/tv-colour' /usr/share/applications/org.beslintu.TvColour.desktop"
OUT=$(gjs -m /tests/tv-colour.js $TVC 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "TV colour logic: $(grep -c '^PASS' <<<"$OUT") gjs tests"
else fail "TV colour logic"; grep -A2 FAIL <<<"$OUT"; fi
# Small built-in screens start at 150 % (spec 019).
DSC=/usr/lib/beslintu/display-scale
check "display scale step installed, runs at boot before the login screen" bash -c "test -x $DSC && grep -qx 'Before=display-manager.service' /usr/lib/systemd/system/beslintu-display-scale.service && test -L /etc/systemd/system/graphical.target.wants/beslintu-display-scale.service"
check "display scale step runs again when a graphics driver adds a connector (udev)" grep -q 'KERNEL=="card\[0-9\]\*-\*", RUN+="/usr/bin/systemctl --no-block start beslintu-display-scale.service"' /usr/lib/udev/rules.d/90-beslintu-display-scale.rules
check "display scale: no small panel here, so no system layout" bash -c "$DSC && ! test -e /etc/xdg/monitors.xml"
OUT=$(python3 /tests/display-scale.py $DSC 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "display scale logic: $(grep -c '^PASS' <<<"$OUT") tests with real panel EDIDs"
else fail "display scale logic"; grep FAIL <<<"$OUT"; fi
# Login screen: GDM settings drop-in (logo, eclipse background, dark, red).
GDMD=/usr/share/gdm/dconf/95-beslintu-settings
check "login screen settings installed" test -s $GDMD
apt-get install -y -qq dconf-cli >/dev/null 2>&1
gdm_settings_ok(){
  rm -rf /tmp/gdmdb; mkdir -p /tmp/gdmdb/src; cp "$GDMD" /tmp/gdmdb/src/
  printf 'file-db:/tmp/gdmdb/db\n' > /tmp/gdmdb/profile
  dconf compile /tmp/gdmdb/db /tmp/gdmdb/src || return 1
  r(){ DCONF_PROFILE=/tmp/gdmdb/profile dconf read "$1"; }
  [ "$(r /org/gnome/login-screen/logo)" = "'/usr/share/pixmaps/beslintu-logo-text-dark.png'" ] &&
  [ "$(r /com/ubuntu/login-screen/background-picture-uri)" = "'file:///usr/share/backgrounds/beslintu/beslintu-eclipse-lock.jpg'" ] &&
  [ "$(r /org/gnome/shell/enabled-extensions)" = "['login-eclipse@beslintu.github.io', 'gjsosk@vishram1123.com']" ] &&
  [ "$(r /com/ubuntu/login-screen/background-size)" = "'cover'" ] &&
  [ "$(r /org/gnome/desktop/interface/accent-color)" = "'red'" ] &&
  [ "$(r /org/gnome/desktop/interface/color-scheme)" = "'prefer-dark'" ]
}
check "login screen settings compile and read back" gdm_settings_ok
check "login screen logo and background files exist" bash -c 'test -s /usr/share/pixmaps/beslintu-logo-text-dark.png && test -s /usr/share/backgrounds/beslintu/beslintu-eclipse-lock.jpg'
# Login eclipse (spec 006): an extension for the login screen only.
LEC=/usr/share/gnome-shell/extensions/login-eclipse@beslintu.github.io
check "login eclipse extension installed" bash -c "test -s $LEC/extension.js && test -s $LEC/stylesheet.css && test -s $LEC/sky.jpg && test -s $LEC/eclipse.png"
check "login eclipse: GNOME Shell 50, login screen only" python3 -c "import json,sys; m=json.load(open('$LEC/metadata.json')); sys.exit(not (m['uuid']=='login-eclipse@beslintu.github.io' and '50' in m['shell-version'] and m['session-modes']==['gdm']))"
check "login eclipse: sprite data matches the sprite" python3 -c "
import json,struct,sys
m=json.load(open('$LEC/eclipse.json')); d=open('$LEC/eclipse.png','rb').read(32)
w,h=struct.unpack('>II',d[16:24]); sys.exit(not (d[:8]==b'\\x89PNG\\r\\n\\x1a\\n' and d[25]==6 and w==h==m['size'] and 0<m['r']<m['cx']<m['size']))"
# Floating on-screen keyboard (GJS OSK), opened from Show Apps or its panel button.
KBD=/usr/share/applications/beslintu-keyboard.desktop
VB=/usr/share/gnome-shell/extensions/volume-boost@beslintu.github.io
check "Volume boost button installed, supports GNOME Shell 50" python3 -c "import json,os,sys; m=json.load(open('$VB/metadata.json')); sys.exit(not (m['uuid']=='volume-boost@beslintu.github.io' and '50' in m['shell-version'] and os.path.getsize('$VB/extension.js')))"
KA=/usr/share/gnome-shell/extensions/keep-awake@beslintu.github.io
check "Keep awake button installed, GNOME Shell 50, also on the lock screen, holds an idle inhibitor" python3 -c "import json,os,sys; m=json.load(open('$KA/metadata.json')); js=open('$KA/extension.js').read(); sys.exit(not (m['uuid']=='keep-awake@beslintu.github.io' and '50' in m['shell-version'] and m.get('session-modes')==['user', 'unlock-dialog'] and os.path.getsize('$KA/icons/keep-awake-symbolic.svg') and \"'Inhibit'\" in js and 'INHIBIT_IDLE = 8;' in js))"
QM=/usr/share/gnome-shell/extensions/quick-menu@beslintu.github.io
check "Quick Menu installed, GNOME Shell 50: plain toggles as icons, GSConnect as Devices" python3 -c "import json,os,sys; m=json.load(open('$QM/metadata.json')); js=open('$QM/extension.js').read(); sys.exit(not (m['uuid']=='quick-menu@beslintu.github.io' and '50' in m['shell-version'] and os.path.getsize('$QM/stylesheet.css') and \"DEVICES = 'Devices'\" in js and \"GSCONNECT = 'GSConnectServiceIndicator'\" in js))"
FN=/usr/share/gnome-shell/extensions/full-names@beslintu.github.io
check "full app names extension installed, supports GNOME Shell 50" python3 -c "import json,os,sys; m=json.load(open('$FN/metadata.json')); sys.exit(not (m['uuid']=='full-names@beslintu.github.io' and '50' in m['shell-version'] and os.path.getsize('$FN/extension.js') and os.path.getsize('$FN/stylesheet.css')))"
OSK=/usr/share/gnome-shell/extensions/gjsosk@vishram1123.com
if [ -e $OSK ]; then
check "floating keyboard installed system-wide, supports GNOME Shell 50" python3 -c "import json,sys; m=json.load(open('$OSK/metadata.json')); sys.exit(not (m['uuid']=='gjsosk@vishram1123.com' and '50' in m['shell-version']))"
check "floating keyboard on the lock and login screens too (spec 019)" python3 -c "import json,sys; m=json.load(open('$OSK/metadata.json')); sys.exit(m.get('session-modes') != ['user', 'unlock-dialog', 'gdm'])"
check "floating keyboard follows the last input device and survives lock (spec 019 patch)" bash -c "grep -q 'global.backend.connect(\"last-device-changed\"' $OSK/extension.js && ! grep -q 'global.stage.connect(\"event\"' $OSK/extension.js"
check "floating keyboard files complete, schema in the system schemas" bash -c "for f in extension.js prefs.js stylesheet.css keycodes.tar.xz physicalLayouts.json; do test -s $OSK/\$f || exit 1; done; ! test -e $OSK/schemas && test -s /usr/share/glib-2.0/schemas/org.gnome.shell.extensions.gjsosk.gschema.xml"
check "floating keyboard: red keys, panel button, closed by default" bash -c 'g(){ GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get "$@"; }; [ "$(g org.gnome.shell.extensions.gjsosk system-accent-col)" = true ] && [ "$(g org.gnome.shell.extensions.gjsosk indicator-enabled)" = true ] && [ "$(g org.gnome.shell.extensions.gjsosk.indicator keyboard-visible)" = false ]'
check "floating keyboard: big enough for fingers (compact, full width, 45 % high, 20 px labels)" bash -c 'g(){ GSETTINGS_SCHEMA_DIR=/tmp/schemas GSETTINGS_BACKEND=memory gsettings get org.gnome.shell.extensions.gjsosk "$1"; }; [ "$(g layout-landscape)" = 4 ] && [ "$(g landscape-width-percent)" = 100 ] && [ "$(g landscape-height-percent)" = 45 ] && [ "$(g font-size-px)" = 20 ]'
check "floating keyboard: grip on the move bar (Beslintu patch)" bash -c "test -s $OSK/ui/icons/hicolor/scalable/actions/grip.svg && grep -q 'actions/grip.svg' $OSK/stylesheet.css"
check "on-screen keyboard launcher in Show Apps" bash -c "grep -qx 'Name=On-Screen Keyboard' $KBD && grep -qx 'Exec=/usr/lib/beslintu/keyboard-toggle' $KBD && test -x /usr/lib/beslintu/keyboard-toggle"
check "on-screen keyboard launcher asks the keyboard to open or close" bash -c 'export XDG_CONFIG_HOME=$(mktemp -d) GSETTINGS_BACKEND=keyfile; /usr/lib/beslintu/keyboard-toggle && [ "$(gsettings get org.gnome.shell.extensions.gjsosk.indicator opened)" = true ]'
fi
# Boot splash: Plymouth two-step theme, the default above Ubuntu's (bgrt 110).
SPLASH=/usr/share/plymouth/themes/beslintu
if [ -e $SPLASH/beslintu.plymouth ]; then
check "splash theme files installed" bash -c "grep -qx 'ModuleName=two-step' $SPLASH/beslintu.plymouth && grep -qx 'ImageDir=$SPLASH' $SPLASH/beslintu.plymouth && for f in entry bullet lock watermark animation-0001 throbber-0001 throbber-0060; do test -s $SPLASH/\$f.png || exit 1; done"
apt-get install -y -qq plymouth-theme-spinner >/dev/null 2>&1   # Ubuntu's own splash (bgrt)
check "splash is the default, above Ubuntu's" bash -c "[ \"\$(readlink -f /usr/share/plymouth/themes/default.plymouth)\" = $SPLASH/beslintu.plymouth ] && update-alternatives --query default.plymouth | grep -qx 'Status: auto'"
check "splash: no initramfs rebuild in a container" bash -c '! test -e /var/lib/beslintu/look-splash.sum'
# A splash the owner picked by hand stays picked across an update.
update-alternatives --set default.plymouth /usr/share/plymouth/themes/bgrt/bgrt.plymouth >/dev/null
apt-get install -y -qq --reinstall beslintu-look >/dev/null 2>&1
check "splash picked by hand stays after an update" bash -c '[ "$(readlink -f /usr/share/plymouth/themes/default.plymouth)" = /usr/share/plymouth/themes/bgrt/bgrt.plymouth ]'
update-alternatives --auto default.plymouth >/dev/null
fi
fi

if apt-cache show beslintu-portable >/dev/null 2>&1; then
section "Portable (beslintu-portable)"
FSTAB0=$(md5sum /etc/fstab)
OUT=$(apt-get install -y beslintu-portable 2>&1); RC=$?
if [ $RC -eq 0 ] && grep -q 'container, skipping' <<<"$OUT"; then pass "installs; initramfs/GRUB steps skipped in a container"
else fail "beslintu-portable install"; tail -5 <<<"$OUT"; fi
for f in /usr/lib/dracut/dracut.conf.d/90-beslintu-portable.conf /usr/lib/systemd/sleep.conf.d/90-beslintu-portable.conf \
         /usr/lib/udev/rules.d/60-beslintu-usb-ssd.rules /etc/default/grub.d/90-beslintu-portable.cfg \
         /etc/grub.d/41_beslintu_portable /etc/apt/apt.conf.d/90beslintu-efi-fallback; do
  check "present: $f" test -s "$f"
done
# The SSH card: our own extension, dev disk only; its parsing tested with gjs.
SSHC=/usr/share/gnome-shell/extensions/ssh-card@beslintu.github.io
check "SSH card installed, supports GNOME Shell 50" python3 -c "import json,sys; m=json.load(open('$SSHC/metadata.json')); sys.exit(not (m['uuid']=='ssh-card@beslintu.github.io' and '50' in m['shell-version']))"
OUT=$(gjs -m /tests/ssh-card.js $SSHC 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "SSH card logic: $(grep -c '^PASS' <<<"$OUT") gjs tests"
else fail "SSH card logic"; grep -A2 FAIL <<<"$OUT"; fi
# The Proton watch (spec 026): dev disk only; its checker tested offline.
PW=/usr/share/gnome-shell/extensions/proton-watch@beslintu.github.io
check "Proton watch installed, supports GNOME Shell 50" python3 -c "import json,sys; m=json.load(open('$PW/metadata.json')); sys.exit(not (m['uuid']=='proton-watch@beslintu.github.io' and '50' in m['shell-version']))"
OUT=$(python3 /tests/proton-watch.py /usr/lib/beslintu/proton-watch 2>&1); RC=$?
if [ $RC -eq 0 ]; then pass "Proton watch: $(grep -c '^PASS' <<<"$OUT") checker tests"
else fail "Proton watch"; grep -A2 FAIL <<<"$OUT"; fi
if [ -x /usr/lib/beslintu/look-setup ]; then
printf "%s" "['dash-to-panel@jderose9.github.com', 'gjsosk@vishram1123.com']" > /tmp/ks/enabled-extensions
look
check "look login script turns the SSH card and the Proton watch on where portable is installed" grep -qx "\['dash-to-panel@jderose9.github.com', 'gjsosk@vishram1123.com', 'ssh-card@beslintu.github.io', 'proton-watch@beslintu.github.io'\]" /tmp/ks/enabled-extensions
fi
check "generic initramfs with USB/NVMe drivers" bash -c "grep -qx 'hostonly=\"no\"' /usr/lib/dracut/dracut.conf.d/90-beslintu-portable.conf && grep -q ' uas usb_storage nvme ' /usr/lib/dracut/dracut.conf.d/90-beslintu-portable.conf"
check "hibernation off" grep -qx 'AllowHibernation=no' /usr/lib/systemd/sleep.conf.d/90-beslintu-portable.conf
check "TRIM and 'none' scheduler for the JMicron bridge" bash -c "grep -q '0583.*provisioning_mode}=\"unmap\"' /usr/lib/udev/rules.d/60-beslintu-usb-ssd.rules && grep -q '0583.*scheduler}=\"none\"' /usr/lib/udev/rules.d/60-beslintu-usb-ssd.rules"
check "USB autosuspend off on the kernel command line" bash -c '. /etc/default/grub.d/90-beslintu-portable.cfg; case "$GRUB_CMDLINE_LINUX_DEFAULT" in *usbcore.autosuspend=-1*) true;; *) false;; esac'
check "boot menu hidden, Esc opens it within 1 s, shown 5 s after a failed boot, no other-OS search" bash -c '. /etc/default/grub.d/90-beslintu-portable.cfg; [ "$GRUB_TIMEOUT_STYLE" = hidden ] && [ "$GRUB_TIMEOUT" = 1 ] && [ "$GRUB_RECORDFAIL_TIMEOUT" = 5 ] && [ "$GRUB_DISABLE_OS_PROBER" = true ]'
G=$(GRUB_DEVICE=/dev/nonexistent GRUB_DEVICE_UUID=1111-TEST /etc/grub.d/41_beslintu_portable)
if grep -q "menuentry 'Safe graphics (nomodeset)'" <<<"$G" && grep -q 'root=UUID=1111-TEST ro .*nomodeset' <<<"$G"; then pass "GRUB safe-graphics entry uses the live root UUID"
else fail "GRUB safe-graphics entry"; echo "$G"; fi
if ! grep -q Ventoy <<<"$G"; then pass "no Ventoy entry without a Ventoy partition"; else fail "Ventoy entry without a Ventoy partition"; fi
apt-get remove -y beslintu-portable >/dev/null 2>&1
check "removed: GRUB settings and entries inactive" bash -c '[ -z "$(/etc/grub.d/41_beslintu_portable)" ] && GRUB_CMDLINE_LINUX_DEFAULT=x && . /etc/default/grub.d/90-beslintu-portable.cfg && [ "$GRUB_CMDLINE_LINUX_DEFAULT" = x ]'
apt-get purge -y beslintu-portable >/dev/null 2>&1
check "purged: no portable files left" bash -c '! ls /usr/lib/dracut/dracut.conf.d/90-beslintu-portable.conf /usr/lib/systemd/sleep.conf.d/90-beslintu-portable.conf /usr/lib/udev/rules.d/60-beslintu-usb-ssd.rules /etc/default/grub.d/90-beslintu-portable.cfg /etc/grub.d/41_beslintu_portable /etc/apt/apt.conf.d/90beslintu-efi-fallback /usr/lib/beslintu/grub-entries /usr/share/gnome-shell/extensions/ssh-card@beslintu.github.io /usr/share/gnome-shell/extensions/proton-watch@beslintu.github.io /usr/lib/beslintu/proton-watch'
check "fstab untouched" bash -c "[ \"\$(md5sum /etc/fstab)\" = '$FSTAB0' ]"
fi

if [ -z "$LIVE" ]; then
section "Tampered repo is rejected"
rm -rf /tmp/bad && cp -r /repo /tmp/bad
sed -i 's/^Description: .*/Description: tampered/' /tmp/bad/dists/resolute-$CHANNEL/InRelease
sed -i 's#file:///repo#file:///tmp/bad#' /etc/apt/sources.list.d/beslintu.sources
rm -rf /var/lib/apt/lists/*_repo_* /var/lib/apt/lists/*_tmp_bad_*
OUT=$(apt-get update 2>&1)
if grep -qE "^(E|W):.*(tmp/bad|signature|not signed)" <<<"$OUT"; then pass "apt refuses a tampered InRelease"
else fail "apt accepted a tampered InRelease"; echo "$OUT" | tail -5; fi
/usr/lib/beslintu/write-sources; rm -rf /var/lib/apt/lists/*_tmp_bad_*; apt-get update -qq >/dev/null 2>&1
fi

if [ -d /answers/script ]; then
section "Answer files (Ventoy and installer ISO)"
apt-get install -y -qq python3-yaml >/dev/null 2>&1
python3 /tests/answer-files.py /answers/script /iso/autoinstall.yaml || FAIL=1
fi

section "Purge"
apt-get purge -y $(BESLINTU_PKGS) >/dev/null 2>&1
check "all Beslintu packages gone" bash -c '! dpkg -l "beslintu-*" 2>/dev/null | grep -q "^[ir][ic]"'
LEFT=$(find /etc -iname '*beslintu*' 2>/dev/null)
if [ -z "$LEFT" ]; then pass "no Beslintu files left in /etc"; else fail "left in /etc: $LEFT"; fi
check "system settings files gone" bash -c "! ls $APT_CONF $UU_CONF $ZRAM_CONF $SYSCTL_CONF $JOURNAL_CONF /usr/lib/beslintu/update-now /usr/share/polkit-1/actions/org.beslintu.update.policy"
check "hardware files gone (Fans menu)" bash -c '! ls /usr/share/gnome-shell/extensions/fans@beslintu.github.io 2>/dev/null'
check "look files gone" bash -c '! ls /usr/share/gnome-shell/extensions/volume-boost@beslintu.github.io /usr/share/gnome-shell/extensions/keep-awake@beslintu.github.io /usr/share/gnome-shell/extensions/quick-menu@beslintu.github.io /usr/share/gnome-shell/extensions/full-names@beslintu.github.io /usr/share/gnome-shell/extensions/dash-to-panel@jderose9.github.com /usr/share/gnome-shell/extensions/status-card@beslintu.github.io /usr/share/gnome-shell/extensions/living-wallpaper@beslintu.github.io /usr/share/gnome-shell/extensions/desktop-items@beslintu.github.io /usr/share/glib-2.0/schemas/org.gnome.shell.extensions.beslintu-desktop.gschema.xml /usr/share/backgrounds/beslintu /usr/share/glib-2.0/schemas/91_beslintu-look.gschema.override /usr/share/gdm/dconf/95-beslintu-settings /usr/share/gnome-shell/extensions/login-eclipse@beslintu.github.io /usr/share/plymouth/themes/beslintu /usr/share/applications/beslintu-keyboard.desktop /usr/lib/beslintu/keyboard-toggle /usr/share/gnome-shell/extensions/gjsosk@vishram1123.com /usr/share/glib-2.0/schemas/org.gnome.shell.extensions.gjsosk.gschema.xml /usr/lib/beslintu/tv-colour /etc/xdg/autostart/beslintu-tv-colour.desktop /usr/lib/beslintu/power /usr/lib/systemd/system/beslintu-power.service /usr/share/applications/org.beslintu.TvColour.desktop /usr/lib/beslintu/display-scale /usr/lib/systemd/system/beslintu-display-scale.service /usr/share/icons/Beslintu /usr/lib/beslintu/ding-touch /usr/share/beslintu/ding-touch /usr/lib/udev/rules.d/90-beslintu-display-scale.rules /usr/lib/beslintu/updater /usr/share/applications/org.beslintu.Updater.desktop /usr/share/beslintu /usr/lib/beslintu/app-names /usr/lib/systemd/system/beslintu-app-names.path /usr/lib/systemd/system/beslintu-app-names.service /usr/share/desktop-directories/Beslintu-System-Tools.directory /usr/share/ubuntu/applications/mimeinfo.cache' && check "no changed menu entries left" bash -c '! grep -rqs X-Beslintu-AppNames /usr/share/ubuntu'

check "Ubuntu's name files back, unchanged" bash -c '[ "$(dpkg --verify base-files 2>&1)" = "$1" ] && ! ls /usr/lib/os-release.ubuntu /etc/issue.ubuntu /etc/issue.net.ubuntu /etc/lsb-release.ubuntu 2>/dev/null && [ "$(. /etc/os-release && echo "$NAME")" = Ubuntu ] && [ -z "$(dpkg-divert --list | grep beslintu)" ]' _ "$BF_VERIFY0"
[ -n "${SPEC008:-}" ] && check "Ubuntu's help links, release offer and Pro advert back, unchanged" bash -c '! ls /etc/update-motd.d/*.ubuntu /etc/update-manager/*.ubuntu /etc/gnome-initial-setup/vendor.conf /usr/share/icons/hicolor/scalable/actions/ubuntu-mascot-light.svg /usr/share/glib-2.0/schemas/90_beslintu-base.gschema.override 2>/dev/null && test -x /etc/update-motd.d/10-help-text -a -x /etc/update-motd.d/91-contract-ua-esm-status && grep -qx Prompt=lts /etc/update-manager/release-upgrades && ! dpkg --verify ubuntu-release-upgrader-core ubuntu-pro-client 2>&1 | grep -q " /etc/"'
check "Ubuntu's splash is the default again" bash -c '[ "$(readlink -f /usr/share/plymouth/themes/default.plymouth)" != /usr/share/plymouth/themes/beslintu/beslintu.plymouth ] && ! update-alternatives --query default.plymouth 2>/dev/null | grep -q beslintu'
check "CoolerControl's source and key that Beslintu added are gone" bash -c '! ls /etc/apt/sources.list.d/coolercontrol.sources /usr/share/keyrings/coolercontrol-archive-keyring.gpg 2>/dev/null'
check "apt still works after purge" apt-get update -qq

echo; [ $FAIL -eq 0 ] && echo "ALL PASSED" || echo "SOME CHECKS FAILED"
exit $FAIL
