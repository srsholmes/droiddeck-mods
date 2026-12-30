# Final Fantasy X

[← All companions](../../README.md#the-companions)

Bottom-screen companion for Final Fantasy X, in the Steam version of FINAL FANTASY X/X-2 HD Remaster (359870).

**Status: 0.1.8. Played on the Thor on 28 December 2026** (0.1.7) without problems, with UnX. Earlier versions were measured there: the launcher, several maps, the chest list and a few battles matched the game, and reading took 0.2 to 0.7% of the time. 0.1.8 was started there in three late areas from edited copies of a save, to see the treasures it adds; the story in between and the bosses are untried.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Final Fantasy X on both screens: a fight above, turn order and weaknesses below, with Hints on" width="480">

<img src="docs/screenshots/map.jpg" alt="The map with Tidus and the save sphere" width="400">

The fight is shown with **Hints** on.

## What it shows

- **Battle:** the turn order, your party's HP and MP, and after Scan or with Sensor the target's health, weaknesses and the game's own text for it. Many enemies are immune to Sensor; of those it shows nothing.
- **Map:** the paths of the game's own small map, you, the goal, save spheres and exits it marks, and the chests you have opened.
- **Setup:** which parts work, and why one doesn't.
- **Settings:** the Hints switch.

**Hints** are off until you turn them on, in Settings or by tapping "Hints are off". The choice is remembered. They add:

- **Battle:** the target's health and weaknesses straight away, or still only after Scan if you prefer, and who can cast the right spell and when.
- **Map:** a dotted way to the goal, the treasures not taken yet, and Al Bhed Primers in the area. About 65 of the game's treasures can't be tracked: most are rewards, such as Belgemine's and the Monster Arena's, and four appear by themselves in the temples. Where a chest can hold one of several things, as in the Omega Ruins, the map says only that it is there. There, opening one chest ticks all of its group, as the game itself does. A second setting also names the next Primer elsewhere, which can be later in the story.

Final Fantasy X-2 is left alone.

## Needs

- DroidDeck with bottom-screen companions.
- The game build of 2026-09-10 (Steam build 25501027), in English. On any other build it says so and reads nothing.
- UnX may stay installed; it is not touched.

## Install

1. **Back up your save**: copy `steamapps/compatdata/359870/pfx/drive_c/users/steamuser/Documents/SQUARE ENIX/FINAL FANTASY X&X-2 HD Remaster` somewhere safe. If it is not there, search for `ffx_000`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- ffx
   ```

   No terminal? Download [ffx.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/ffx.ddcompanion) on the handheld.

3. Close the game. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Final Fantasy X/X-2.
4. Start the game from Steam as always. The usual launcher must appear. Choose FFX and load a save.

To update, do steps 2 and 3 again.

`FFXDS.exe` starts that launcher, then reads the running game from outside. It can't write to the game or your saves. Pictures, font and texts are copied from your own game into `FFXDS/cache/`; none are in the package.

## If something fails

Open an issue with a picture of the Setup screen and `FFXDS/FFXDS.log` from the game's folder. Copy the log before the next start, which empties it.

## Undo

Close the game and turn the companion off in DroidDeck. The launcher swap is undone and the `FFXDS` folder is deleted. If the folder is still in the game's folder, delete it by hand; no game file is in it.

## Working on it

`bun run check` here, and `game-src/build.sh` after a change to `game-src/` (needs mingw-w64). Sources and licences: [NOTICES.md](NOTICES.md).
