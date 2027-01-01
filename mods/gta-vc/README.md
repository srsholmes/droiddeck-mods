# Grand Theft Auto: Vice City - The Definitive Edition

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version (1546990).

**Status: 0.1.2. Played on the Thor on 28 December 2026** without problems. In an earlier version the map, health, money, district and mission target were compared with the game, on foot and in a car, and match, at about 29.5 fps. On a Windows PC, on 1 January 2027, buildings, wanted stars, weapons, a waypoint and its route matched too, also to places off the road: on lawns, the beach and behind buildings. So did picking up a hidden package: it left the map. Long sessions are untried.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Grand Theft Auto: Vice City - The Definitive Edition on both screens: riding through Ocean Beach above, the map with the way by road to a mark below" width="480">

<img src="docs/screenshots/map.jpg" alt="The map of Vice City at Washington Beach" width="400">

## What it shows

- **Map:** the whole city with you on it, the game's own markers, the name of the district, and the way by road to one place, with its distance: your waypoint, or the mission's marker. The roads are those of the game's own radar. In the air, at sea or far from any road the line is straight.
- **Tommy:** money, health, armour, wanted level, time, and every weapon with its bullets.
- **Left:** hidden packages, rampages and stunt jumps found.
- **Setup:** how far the start got, what works, and three switches that are off at the start: **Hints** (with the police after you the way to the nearest Pay 'n' Spray, what to do in danger, and what the next ten packages bring), how far the nearest package is, and all packages on the map.

Map, icons, paintings and letters come from your own game's files. If they can't be read, the page draws its own simpler ones and Setup says why.

## Good to know

- The whole map is visible from the start, also the island the story has not opened yet.
- The package rewards that Hints adds are from public guides, not from the game.
- Rampages and stunt jumps are counted, but their places are not known.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game. Known to work: 1.0.113.21181. Another build works as far as its values are found; Setup lists what is missing.

## Install

1. Back up your save: `steamapps/compatdata/1546990/pfx/drive_c/users/steamuser/Documents/Rockstar Games`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- gta-vc
   ```

   No terminal? Download [gta-vc.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/gta-vc.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Grand Theft Auto: Vice City - The Definitive Edition.
4. Start the game from Steam as always and load a save. The Rockstar launcher opens as before.

To update, do steps 2 and 3 again.

`GTAVCDS.exe` starts the game, then reads it from outside. It can't write to the game, the launcher or your saves, it loads nothing into them, and it is no mod loader. It is for the single-player game; there is no online part.

## If something fails

Open an issue with a picture of the Setup screen and `GTAVCDS/log.txt`. If you cancel in the Rockstar launcher, Steam may show the game as running for up to 12 minutes, because the helper waits that long. **Stop** in Steam ends it.

## Undo

Close the game and turn the companion off in DroidDeck. The swap is undone and the `GTAVCDS` folder is deleted. If the folder is still there, delete it by hand; no game file is in it.

## Working on it

`bun run check` here, `bunx vitest run mods/gta-vc packages/gta-de` from the root (the helper's tests need a C compiler), and `game-src/build.sh` after a change to `game-src/` or `packages/gta-de/native/` (needs mingw-w64). `python3 -I game-src/check-signatures.py ViceCity.exe` checks every code pattern against your own copy of the program. For the preview with the game's art put your own `map.bin` and `art.bin` into `game-files/GTAVCDS/` and say "ready" in the `files` line of a fixture. The code shared with the other two games: [packages/gta-de](../../packages/gta-de/README.md). Sources and licences: [NOTICES.md](NOTICES.md).
