# Branding checklist

Every place a person can see the system's name. G3's metric is the number of
rows still marked **Ubuntu**. Status: **Beslintu** (done), **Ubuntu** (open),
**n/a** (Ubuntu's name is correct there, e.g. a link to Ubuntu's servers).

| Where | What shows | Status | How (spec) |
|-------|-----------|--------|------------|
| Settings › About | name and logo | Beslintu | os-release `PRETTY_NAME` and `LOGO` (004/01) |
| `hostnamectl`, `/etc/os-release` | "Operating System" | Beslintu | os-release (004/01) |
| Text console login | `/etc/issue` banner | Beslintu | diverted `/etc/issue` (004/01) |
| SSH/telnet banner | `/etc/issue.net` | Beslintu | diverted `/etc/issue.net` (004/01) |
| `lsb_release -d` | description | Beslintu | `DISTRIB_DESCRIPTION` (004/01) |
| Boot menu (GRUB) | entry names | Beslintu | GRUB reads os-release `NAME` (004/01); hidden unless Esc (004/05) |
| Boot splash | logo and name | Beslintu | Plymouth theme (004/03) |
| Disk-password prompt | splash style | Beslintu | Plymouth theme (004/03) |
| Login screen | background, logo, eclipse behind the picture | Beslintu | GDM settings drop-in (004/02), login eclipse extension (006) |
| Lock screen | background | Beslintu | eclipse lock image (beslintu-look) |
| Desktop | wallpaper, theme, panel | Beslintu | beslintu-look |
| Installer ISO boot menu | entry names | Beslintu | `iso/grub.cfg` (009/02) |
| Installer ISO live session | boot splash, wallpaper, theme | Beslintu | initrd addition, `iso/live/` (009/02) |
| Installer app | "Welcome to Ubuntu", slides, logo | n/a | Ubuntu's own installer app, kept as is (spec 009) |
| First-login welcome | title, picture, Pro and Insights pages | Beslintu | title from os-release; logo shadows the mascot; Ubuntu pages skipped (008). Its release-notes link opens Ubuntu's notes for the base (n/a) |
| Software Updater | Ubuntu in its texts | n/a | an Ubuntu app opened on purpose; never opens by itself, no release offer (008) |
| Login message of the day (SSH) | header, one Beslintu line (version, channel) | Beslintu | header from `lsb_release`; help links replaced, Pro advert off; news already off on 26.04 (008) |

Ubuntu's name stays where it is the truth: package names, Ubuntu's servers,
`ubuntu-*` tools, "Ubuntu Pro", licence texts, and `ID=ubuntu` /
`DISTRIB_ID=Ubuntu` for programs (DESIGN rule).

Open: 0.
