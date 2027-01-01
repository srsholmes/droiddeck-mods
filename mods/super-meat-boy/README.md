# Super Meat Boy

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version of Super Meat Boy (40800).

**Status:** tested on the Thor with game version 1.2.5, in the first levels of the Forest. On a Windows PC, on 1 January 2027, with a made-up save, the level select of all seven chapters, light and dark, the Forest's boss fight, a warp zone, levels inside The End and **Hints** were right too. Not seen yet: picking up a bandage, finishing a dark level or a warp zone, and beating a boss; these were tested on a Mac only, against a made-up game.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Super Meat Boy on both screens: level 1-1 complete above, the time of 8.48 seconds and what is missing to an A+ below" width="480">

<img src="docs/screenshots/level-select.jpg" alt="Super Meat Boy on both screens: the level select above, the levels of the Forest with the best time of 1-1 below" width="480">

## What it shows

- **Now**, while you choose a level: all levels of the chapter. Blood means beaten; signs show an A+, the bandage and a warp zone you found. Beside them is the level you are on: your best, the A+ time and how much you still have to gain. Tap another level to see its times.
- **Now**, in a level: your best and the A+ time, large, with your deaths and time here. When you reach the end: your time, whether it is a new best and by how much, an A+, and the bandage.
- **Chapters:** light and dark levels, A+, bandages and boss of each chapter, with the game's own percentage and your deaths on top. Tap a chapter to see its levels.
- **Setup:** the Hints switch, how far the link got, versions, and the log file.

**Hints** are off until you turn them on in Setup. They mark the levels that hide a warp zone you have not found.

In a warp zone there is no A+, and the game writes bandages and times down only when the whole zone is done. In a race against the clock, and with Meat Ninja or Mr. Minecraft, the game keeps no best time, so the result is only the time.

It only reads. Saves, achievements and the game's own files are never changed. A chapter that is not open yet has no name here.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of the game, 1.2.5. On another version, or if reading the game fails, the page shows the levels from your save file, without the level you are in.

## Install

1. Back up your save: copy the folder `UserData` in the game's folder.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- super-meat-boy
   ```

   No terminal? Download [super-meat-boy.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/super-meat-boy.ddcompanion) on the handheld.

3. Close the game. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Super Meat Boy.
4. Start the game from Steam as always.

To update, do steps 2 and 3 again.

`SMBDS.exe` starts the game, then reads it from outside. It cannot write to the game or your save.

## If something fails

Open an issue with a picture of the Setup screen and `SMBDS/SMBDS.log` from the game's folder. Copy the log before the next start, which empties it.

## Undo

Close the game and turn the companion off in DroidDeck. The game starts directly again and the `SMBDS` folder is deleted. If the folder is still there, delete it by hand; no game file is in it.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. `game-src/build.sh` builds the helper after a change to `game-src/` (needs mingw-w64). `bun scripts/preview-files.ts` fills the preview with made-up level names, A+ times and a save; without it the preview has numbers only, which is also a state to look at.

Sources and licences: [NOTICES.md](NOTICES.md).
