# Grand Theft Auto III - The Definitive Edition

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version (1546970).

**Status: 0.1.2. Played on the Thor on 28 December 2026** without problems. In an earlier version the map, mission target, money, health and clock were compared with the game and match, at 30 fps. On a Windows PC, on 1 January 2027, wanted stars, a waypoint and its route, weapons and picking up a package matched too. So did the route up the driveway to the first hideout and out again. The second and third island matched as well, on foot and in a car, and so did walking out of a shop. The test moved the player there with a script. Long sessions are untried.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Grand Theft Auto III - The Definitive Edition on both screens: Liberty City above, the map with the way by road to the mission target below" width="480">

<img src="docs/screenshots/left.jpg" alt="Hidden packages, rampages and stunt jumps left" width="400">

## What it shows

- **Map:** Liberty City at night with you on it, the game's own markers, and the way by road, with its distance, to your waypoint, the marker you tap, or the nearest mission marker. The roads are those of the game's own radar. In the air, at sea or far from any road the line is straight. Also stars, health, armour, the car's health, the weapon in your hand, money and clock.
- **Left to find:** how many hidden packages, rampages and stunt jumps are left. Numbers only.
- **Setup:** the values beside where the game shows the same ones, what works, and two switches that are off at the start: packages and rampages on the map.

Map, icons, pictures and letters come from your own game's files. If they can't be read, the page draws its own simpler ones and Setup says why.

## Good to know

- The whole map is visible from the start, also the islands the story has not opened yet.
- Stunt jumps are counted, but their places are not known.
- It does not know yet when you are inside a building.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game. Known to work: 1.0.113.21181. Another build works as far as its values are found; Setup lists what is missing.

## Install

1. Back up your save: `steamapps/compatdata/1546970/pfx/drive_c/users/steamuser/Documents/Rockstar Games`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- gta-3
   ```

   No terminal? Download [gta-3.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/gta-3.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Grand Theft Auto III - The Definitive Edition.
4. Start the game from Steam as always and load a save. The Rockstar launcher opens as before.

To update, do steps 2 and 3 again.

`GTA3DS.exe` starts the game, then reads it from outside. It can't write to the game, the launcher or your saves, it loads nothing into them, and it is no mod loader. It is for the single-player game; there is no online part.

## If something fails

Open an issue with a picture of the Setup screen and `GTA3DS/log.txt`. If you cancel in the Rockstar launcher, Steam may show the game as running for up to 12 minutes, because the helper waits that long. **Stop** in Steam ends it.

## Undo

Close the game and turn the companion off in DroidDeck. The swap is undone and the `GTA3DS` folder is deleted. If the folder is still there, delete it by hand; no game file is in it.

## Working on it

`bun run check` here, `bunx vitest run mods/gta-3 packages/gta-de` from the root (the helper's tests need a C compiler), and `game-src/build.sh` after a change to `game-src/`, `packages/gta-de/native/` or `game-link/native/`, or to the version (needs mingw-w64). For the preview with the game's art put your own `map.bin` and `art.bin` into `game-files/GTA3DS/` and say "ready" in the `files` line of a fixture. The code shared with the other two games: [packages/gta-de](../../packages/gta-de/README.md). Sources and licences: [NOTICES.md](NOTICES.md).
