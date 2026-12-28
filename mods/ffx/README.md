# Final Fantasy X

Bottom-screen companion for Final Fantasy X, in the Steam version of FINAL FANTASY X/X-2 HD Remaster (359870).

**Status: 0.1.6. Runs on the Thor since 28 December 2026**, tried there up to 0.1.3 (0.1.4 to 0.1.6 are not), with UnX: the launcher, several maps, the chest list and a few battles. Reading took 0.2 to 0.7% of the time, the slowest read 13 ms. Only the start of the game has been played with it, so later areas and bosses are untried. What to check: [docs/device-test.md](docs/device-test.md).

## Screenshots

<!-- From the Thor, with the game running and no account names in them. To come:
![A battle: turn order, health and the spell that hits the weakness](docs/screenshots/battle.png)
![The map: the paths, you, the way to go and the chests](docs/screenshots/map.png)
![Setup: which parts work](docs/screenshots/setup.png)
-->

## What it shows

- **Battle:** the turn order, the target's health and weaknesses, who can cast the right spell and when, and the game's own Scan text.
- **Map:** the area's paths, you, the way to the game's goal, save spheres, exits and the chests that can be tracked, opened or not. About 115 of the game's treasures can't be.
- **Setup:** which parts work, and why one doesn't.
- **Settings:** weaknesses straight away or only after Scan; later story hidden or shown.

Final Fantasy X-2 is left alone.

## Needs

- DroidDeck with bottom-screen companions.
- The game build of 2026-09-10 (Steam build 25501027), in English. On any other build it says so and reads nothing.
- UnX may stay installed; it is not touched.

## Install

1. **Back up your save**, see [docs/device-test.md](docs/device-test.md).
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- ffx
   ```

   No terminal? Download [ffx.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/ffx.ddcompanion) on the handheld.

3. Close the game. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Final Fantasy X/X-2.
4. Start the game from Steam as always. The usual launcher must appear. Choose FFX and load a save.

To update, do steps 2 and 3 again.

`FFXDS.exe` starts that launcher, then reads the running game from outside. It can't write to the game or your saves. Pictures, font and texts are copied from your own game into `FFXDS/cache/`; none are in the package.

## Undo

Close the game and turn the companion off in DroidDeck. The launcher swap is undone and the `FFXDS` folder is deleted. If the folder is still in the game's folder, delete it by hand; no game file is in it.

## Working on it

`bun run check` here, and `game-src/build.sh` after a change to `game-src/` (needs mingw-w64). Plan: [docs/plan.md](docs/plan.md). Sources and licences: [NOTICES.md](NOTICES.md).
