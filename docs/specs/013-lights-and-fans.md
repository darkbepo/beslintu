# 013: Lights and fans

Status: in-progress
Blocked by: None
Claimed by: Claude Code · manly-nvme · 2026-12-11 00:12
Milestone: M8
Goals: G8, G2

## Problem Statement
On a Beslintu desktop, RGB lights (motherboard, RAM, fans, peripherals) can't
be changed at all, and the fans run on whatever curve the BIOS has, with no
way to make the PC quieter or cool harder without entering the BIOS. Windows
users get vendor apps for both; on Beslintu there is nothing, and the Linux
tools that exist need setup (drivers, udev rules, kernel modules, Secure Boot
keys) that a family member can't do.

On the owner's desktop PC (Gigabyte B660M GAMING DDR4, RTX 3070 Founders
Edition, G.Skill Trident Z RGB DDR4) Linux today reads no fan and controls
none: the board's fan chip (ITE IT8689E) is not handled by Ubuntu's kernel.

## Solution
A new removable package, **`beslintu-hardware`**, installed once on desktops
(no battery) and recommended by `beslintu-desktop`. Laptops don't get it
(their fans belong to the firmware); anyone can still install it by hand.

**Lights: OpenRGB** (Ubuntu's archive, 0.9). It is in the app grid; nothing
changes until the user changes something.
- The lights are reachable without root (OpenRGB's own udev rules).
- RAM lighting works on DDR4 machines: Beslintu loads `i2c-dev` at boot
  there. On DDR5 machines it stays off (reports of RGB tools damaging DDR5's
  settings chip); a user can still turn it on by hand.
- Beslintu never adds `acpi_enforce_resources=lax`, even where a board
  would need it for lighting.
- A profile the user saves in OpenRGB under the name **Beslintu** is applied
  at every login and after waking from sleep (some lights, often RAM, go back
  to a rainbow). No such profile: nothing is applied.

**Fans: CoolerControl** (its own signed apt repo, `apt.coolercontrol.org`,
updated automatically like Brave and Steam). Beslintu adds three modes:

| Mode | For | CPU and case fans (by CPU temperature) |
|------|-----|---------------------------------------|
| **Quiet** (default) | everyday use | slow and quiet up to about 50 °C, rising gently, full speed from 85 °C |
| **Balanced** | long gaming sessions | starts rising earlier, full speed from 80 °C |
| **Performance** | heavy loads | fast early, full speed from 75 °C |

Starting numbers for Quiet: 25 % up to 50 °C, 40 % at 65 °C, 70 % at 80 °C,
100 % from 85 °C. All three are tuned on the owner's desktop before release.
The GPU fan is never touched: NVIDIA's own curve is already quiet (stops at
idle) and safe. Quiet is applied on first start; the user's choice is kept.

**Switching modes** takes one click in the top-right system menu (next to
Wi-Fi and sound): **Fans: Quiet / Balanced / Performance**. CoolerControl
stays in the app grid for anyone who wants their own curves (it asks for its
own password the first time it is opened; left as CoolerControl made it).

**Case fans on boards that need an extra driver** (Gigabyte, newer MSI):
opt-in only, never prompted. The Fans menu then shows one more item,
**Control case fans too…**. It explains in plain words that this needs one
restart with a blue screen (about 20 seconds), then on Continue:
installs the fan driver (`it87-dkms` or `nct6687d-dkms` from CoolerControl's
repo), prepares a Secure Boot key with the password `1234`, and shows the
steps (Enroll MOK, Continue, Yes, `1234`, Reboot) right before restarting.
Skipped or failed: nothing breaks; the case fans keep the BIOS curve and the
item stays in the menu. If a later kernel update ever leaves the driver
unbuilt, the case fans fall back to the BIOS curve; booting is never
affected. Boards whose fan chip the kernel already supports (most ASUS) need
none of this.

## User Stories
1. As a family member with a gaming PC, I want its fans quiet by default, so that the PC doesn't hum while I browse or watch.
2. As a family member, I want to switch to Balanced or Performance in one click before a game, so that the PC stays cool under load without me learning fan curves.
3. As a family member, I want the PC to stay safe whatever mode I pick, so that I can't overheat it by choosing Quiet.
4. As a family member with RGB lights, I want one app that controls the board, RAM and other lights, so that I don't need a vendor app per brand.
5. As a family member, I want my lights left exactly as they are until I change them, so that installing Beslintu doesn't surprise me.
6. As a family member, I want my chosen colours to come back after a restart and after sleep, so that I set them once.
7. As a family member with DDR5 RAM, I want Beslintu not to risk my RAM for lighting, so that the PC keeps working.
8. As a family member with a Gigabyte or MSI board, I want case-fan control to be my choice, with plain steps, so that I'm never pushed into a technical blue screen.
9. As a family member who skips or botches the blue screen, I want nothing to break, so that trying is safe.
10. As the owner, I want laptops left alone, so that their firmware keeps managing their fans.
11. As the owner, I want the apps updated automatically, so that new devices and fixes arrive without work.
12. As the owner, I want a kernel update never to stop a PC from booting because of a fan driver, so that G2 holds.
13. As the owner, I want to remove `beslintu-hardware` and have the PC go back to BIOS fan control, so that it's reversible.
14. As a power user, I want CoolerControl still available for my own curves, so that the presets don't limit me.

## Implementation Decisions
- **Package `beslintu-hardware`**: depends on `openrgb` and `coolercontrol`;
  ships CoolerControl's apt source and key (the way `beslintu-apps` ships
  Brave's), Beslintu's three fan modes, the login and resume hook for the
  OpenRGB profile, the `i2c-dev` loader for DDR4, and the Fans menu
  extension. Recommended by `beslintu-desktop`; the `vendor-apps` helper
  installs it once on machines without a battery (as it does
  `beslintu-games`). Removed: CoolerControl stops and the BIOS curve is back;
  a user's own removal is respected (like games and LibreOffice).
- **Fan modes** live in CoolerControl as its own profiles and modes, created
  by a small Beslintu helper through CoolerControl's local API on first start
  (CoolerControl's config files are daemon-owned, and its curves are keyed by
  device; the API is the stable way). The helper assigns the mode's curve to
  every CPU and case fan CoolerControl reports, and to none of the GPU's.
  Re-run when new fans appear (after the opt-in driver).
- **Curves** are data in one place (temperature → percent points per mode),
  read by the helper; source of truth for docs and tests.
- **The Fans menu** is a small GNOME Shell extension in Quick Settings: shows
  the active mode, switches it through the helper, shows "Control case fans
  too…" only when the board needs an extra driver and it isn't installed.
  Hidden when CoolerControl isn't running.
- **"Needs an extra driver"**: a desktop whose hwmon shows no controllable fan
  and whose board vendor is Gigabyte or Micro-Star (MSI). Which driver:
  Gigabyte → `it87-dkms` (with its `mmio` default), MSI → `nct6687d-dkms`.
- **DDR4 vs DDR5**: the RAM's settings chip driver (`ee1004` = DDR4,
  `spd5118` = DDR5) decides whether `i2c-dev` is loaded.
- **Secure Boot key** for the opt-in driver: Ubuntu's own DKMS signing key
  (`/var/lib/shim-signed/mok`), imported with `mokutil` and the fixed
  password `1234` (the real protection is the person at the blue screen).
- Logged in DECISIONS.md: CoolerControl's repo as a new outside source; the
  DDR4-only RAM lighting rule; never `acpi_enforce_resources=lax`; the
  opt-in-only extra driver.

## Testing Decisions
Good tests check what a user or the system sees (modes that exist, which
fans a mode drives, files and services present), not how the helper does it.
- **Pure logic** (curves per mode, which fans a mode applies to, "needs an
  extra driver", DDR4/DDR5 decision, menu state), tested like
  `tests/status-card.js` and `tests/battery-care.py` (prior art), with fake
  hwmon, DMI and SPD trees like `tests/power-meter.sh`.
- **Container** (`tests/acceptance.sh`, the release test): package installs
  non-interactively with CoolerControl's repo; apt update verifies its
  signature; desktop-only install by the helper; laptop (fake battery) skips
  it; `i2c-dev` loader only with a fake DDR4 chip; a user's removal stays
  removed; purge leaves no Beslintu files and CoolerControl's source gone.
  The helper's modes against a running `coolercontrold` if it starts in the
  container, else against a fake API.
- **Headless shell** (`tests/headless-shell/run`): the Fans menu shows the
  three modes and switches.
- **Live check on the owner's desktop**: OpenRGB finds the RGB Fusion 2
  controller and the Trident Z RAM; a "Beslintu" profile comes back after a
  restart and after sleep; Quiet is audibly quiet at idle and keeps the CPU
  below 85 °C under a long load; switching modes changes fan speed; the opt-in
  case-fan flow works end to end (driver, blue screen, fans controllable).
  Curves tuned from these runs.

## Out of Scope
- Our own RGB or fan app; RGB effects beyond what OpenRGB offers.
- OpenRGB 1.x (move when Ubuntu ships it).
- GPU fan curves; AIO pump control beyond what CoolerControl does itself.
- Laptops; prompting anyone about the extra driver; turning Secure Boot off.

## Further Notes
- Desktop facts (2026-12-11): RGB Fusion 2 USB `048d:5702`, RTX 3070 FE
  (logo LED only), G.Skill F4-3600C17-16GTZR, `i2c_i801` loaded, no `pwm`
  in hwmon.
- The current out-of-tree it87 driver (since Aug 2026) controls IT8689E
  without the old BIOS-curve workaround; CoolerControl's docs still mention
  it, so the live check confirms it.

## Acceptance criteria
- [ ] `beslintu-hardware` installed once on desktops, never on laptops; removable and respected
- [ ] OpenRGB works without root; RAM lighting only on DDR4; never `acpi_enforce_resources=lax`
- [ ] "Beslintu" OpenRGB profile applied at login and after sleep
- [ ] CoolerControl from its signed repo; Quiet applied on first start; GPU fan untouched
- [ ] Fans: Quiet / Balanced / Performance in the top-right menu, one click
- [ ] Opt-in "Control case fans too…" on Gigabyte/MSI boards: driver, guided key, nothing breaks if skipped
- [ ] Tests above pass; DESIGN.md and DECISIONS.md updated
- [ ] Released, and the owner checks lights and fans on the desktop PC

## Comments
