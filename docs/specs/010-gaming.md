# 010: Games just work

Status: in-progress
Blocked by: None
Milestone: M5
Goals: G5, G1, G2

## Problem Statement
The family wants to play games on Beslintu PCs: Steam games, free and bought
Epic and GOG games, and Windows games from other places that come as a plain
installer. Today a Beslintu machine has none of the tools for that. Setting
them up by hand on Linux means picking Wine or Proton versions, prefixes, 32-bit
libraries and drivers, which nobody in the family will do, and which would
drift apart from machine to machine.

## Solution
Every family install gets a removable `beslintu-games` package. After the
first login with a network connection the machine has:

- **Steam**, from Valve's own apt repo, with Proton for Windows games.
- **Heroic Games Launcher** for Epic, GOG and Amazon games, kept current like
  Discord and Parsec.
- **Double-click Windows games:** opening any Windows `.exe` or `.msi` runs it
  with Proton in one shared Beslintu games folder, with no questions. A game
  an installer puts in its Start menu appears in the Beslintu app menu.
- **GameMode** on by default for Steam, Heroic and double-clicked games.
- **Graphics drivers that games need:** 32-bit graphics libraries for AMD and
  Intel, and on a PC with NVIDIA graphics the matching 32-bit NVIDIA
  libraries, so Steam and Proton work there too.

Removing `beslintu-games` leaves the rest of Beslintu working. An app the
user removes (for example Heroic) is not put back.

## User Stories
1. As a family member, I want Steam already in the app menu, so that I can sign in and play without installing anything.
2. As a family member, I want Windows-only Steam games to start with the Play button, so that I don't need to know about Proton.
3. As a family member, I want Heroic in the app menu, so that I can sign in to Epic or GOG and play my games there.
4. As a family member, I want to claim and play Epic's free games, so that we don't miss them for being on Linux.
5. As a family member, I want to double-click a Windows game installer I downloaded, so that it installs like on Windows.
6. As a family member, I want a game I installed by double-click to show up in the app menu, so that I can start it again later without finding the file.
7. As a family member, I want to double-click a game's `.exe` that needs no installer, so that it simply starts.
8. As a family member, I want games to run with GameMode, so that they run as smoothly as the PC allows.
9. As a family member on the PC with NVIDIA graphics, I want games to use the NVIDIA card, so that they run as fast as on Windows.
10. As a family member, I want a short, plain message when a game can't start, so that I know it's the game and not the PC.
11. As a family member, I want updates to Steam, Heroic and Proton to happen by themselves, so that games keep working without me doing anything.
12. As the owner, I want gaming on every family install by default, so that I don't set it up machine by machine (G5, G4).
13. As the owner, I want to remove gaming from one machine with one package removal, so that a PC without gamers stays lean.
14. As the owner, I want removed launchers to stay removed, so that the helper doesn't fight a choice the family made.
15. As the owner, I want gaming changes to go through testing and stable like every other change, so that a gaming update never breaks a machine (G2).
16. As the owner, I want the 32-bit libraries that gaming adds to update through the normal unattended updates, so that they don't become a hole in updates (G1).
17. As the owner, I want an offline install to finish without the gaming apps, so that it isn't blocked, and the apps to arrive once the machine goes online.
18. As the owner, I want the portable disk to keep working on PCs with and without NVIDIA graphics, so that gaming doesn't break moving the disk.
19. As the owner, I want all Windows games on a machine to share one folder per user, so that saves and settings are in one known place to back up.
20. As the owner, I want the container test to check what `beslintu-games` puts on a machine, so that a broken package is caught before testing.

## Implementation Decisions
- **New package `beslintu-games`**, Recommended by `beslintu-desktop` next to
  `beslintu-apps`, so family installs (answer file, ISO, bootstrap) get it and
  it can be removed alone. It depends only on things that keep the rest of
  Beslintu working without it.
- **Steam** from Valve's apt repo, set up like Brave's and AnyDesk's: Beslintu
  ships the repo source and its own copy of Valve's signing key, so key
  changes come as updates. Ubuntu's Steam snap is not used.
- **32-bit support:** the package turns on the i386 architecture once, when
  it is installed, and the needed 32-bit graphics libraries come in as normal
  packages, so unattended-upgrades updates them. Removing the package leaves
  i386 on (turning it off would remove 32-bit packages the user may rely on).
- **Installs go through the `vendor-apps` helper,** as for the other apps:
  Steam, Heroic and the Proton runner the first time, never reinstalled after
  the user removes one. Heroic and the runner are kept current from their
  vendors' release downloads, like Discord and Parsec. `vendor-apps` learns
  these without changing how it treats the apps it has today.
- **Double-click runner:** a Beslintu launcher registered as the default
  handler for Windows programs (`.exe`, `.msi`). It runs the file with
  umu-launcher (the Proton runner outside Steam) in one prefix per user under
  the user's home games folder, with GameMode. No dialog on the normal path.
  Proton turns off Wine's own menu shortcuts, so after a run the launcher turns
  new Start-menu shortcuts in the prefix into Beslintu app-menu entries, and
  removes entries whose program is gone.
- **When a game fails:** the runner shows one plain notification ("This game
  couldn't start on Beslintu") and keeps a log in the prefix; nothing more.
- **GameMode** from Ubuntu's archive, used by default: Steam's and Heroic's
  launch settings and the runner start games through it.
- **NVIDIA:** on a PC with the NVIDIA driver, the matching 32-bit NVIDIA
  libraries are installed so Steam and Proton can use the card. This follows
  the existing per-machine NVIDIA rule of the portable disk: nothing in
  `beslintu-games` may assume NVIDIA is present, and a disk that boots on an
  AMD or Intel PC afterwards must still work.
- **Lutris is not used:** it needs choices per game, which this spec avoids.
- Design change: DESIGN.md gets the new package and DECISIONS.md a decision
  for it (Steam repo, i386, runner) in the commit that builds it.

## Testing Decisions
- Test what a machine shows, not how the helper does it.
- **Container test (`tests/acceptance.sh`), the main seam:** after installing
  `beslintu-games` it checks Valve's repo and key, i386 turned on, GameMode
  installed, the runner as default handler for `.exe` and `.msi`, the
  `vendor-apps` state for the new apps (installed once, not reinstalled after
  removal, as for Discord and Parsec today), that removing `beslintu-games`
  leaves `beslintu-desktop`'s other parts working, and the upgrade from the
  published repo.
- **Runner test (new, next to `tests/`):** runs the launcher with a fake
  `umu-run` and a fake prefix holding Start-menu shortcuts, and checks the
  menu entries it makes and removes, the prefix it uses and the failure
  notification. No real Windows program is run.
- **Real checks by the owner:** on this laptop (AMD) and the family PC with
  NVIDIA: a free Steam game made for Windows, a free Epic or GOG game in
  Heroic, and a free DRM-free Windows installer (for example from itch.io)
  started by double-click, then started again from the app menu. On the NVIDIA
  PC, the game uses the NVIDIA card. Then the portable disk still boots on an
  AMD or Intel PC.

## Out of Scope
- Games whose anti-cheat blocks Linux (for example Valorant, Fortnite, League
  of Legends): they can't run, whatever Beslintu does. Parsec to a Windows PC
  is the way to play those.
- Lutris, Bottles and per-game Wine settings.
- Making pirated copies or repacks work: the runner is built and tested for
  legitimate DRM-free installers only.
- Sandboxing Windows programs: Wine and Proton are not a sandbox, and the
  family should only run games from trusted sources.
- MangoHud and other overlays (backlog candidate).
- Game streaming servers (Sunshine) and controller set-up beyond what Steam
  already does.

## Further Notes
- Check before building, not assumed here: Valve's repo and key for 26.04,
  how umu-launcher and Heroic ship for Ubuntu (release `.deb`s), and which
  32-bit NVIDIA packages go with Ubuntu's NVIDIA driver on 26.04.
- G5's metric counts setup steps between a fresh install and playing; signing
  in to Steam, Epic or GOG doesn't count.
- Starts after M4 (ticket 009/05); it doesn't block it.

## Comments
- 2026-12-09 (Claude Code): Sources checked. Valve's apt repo (`repo.steampowered.com/steam`, suite `stable`, signed, amd64 and i386) has `steam-launcher` 1.0.0.87 and `steam-libs-i386`; its key is at `/steam/archive/stable/steam.gpg`. Ubuntu's own `steam-installer` is older (1.0.0.85). Heroic ships a release `.deb` on GitHub (2.22.4). umu-launcher ships release `.deb`s built for resolute (`umu-launcher` and `python3-umu-launcher`, 1.4.4); it isn't in Ubuntu's archive. GameMode is in the archive (1.8.2). Ubuntu's NVIDIA driver is 620 (`libnvidia-gl-620`, 615 and 610 are transitional). GitHub's API refuses unauthenticated calls from this network (403), so the helper should find the newest release from the releases page redirect, not the API.
- 2026-12-09 (Claude Code): Tickets 01 to 04 built (28f6bbf) and the container test passes. Differences from this spec, logged as decisions 0030 to 0032: Steam's own package adds Valve's repo, so Beslintu's copy is used for the first install only; Beslintu keeps one GE-Proton per machine (umu's own download goes through GitHub's API); umu-run gets an AppArmor profile like Ubuntu's Steam one; GameMode wraps double-clicked games only (Steam has no global launch option, and Heroic's setting is in its own config). No real game has run yet: that's ticket 05.
