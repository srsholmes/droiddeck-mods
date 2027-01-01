# VVVVVV

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version of VVVVVV (70300).

**Status: 0.1.0 ran on the Thor on 30 December 2026** with the Steam version, 2.4.4: the map, room names, deaths, time and saves agreed with the game, at 60 fps with and without it. On a Windows PC, on 1 January 2027, picking up a trinket, all 17 teleporters, the tower, a time trial, the Secret Lab and a level made by a player were right too. Not seen yet: finishing a trial.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="VVVVVV on both screens: a room above, the ship's map with that room marked below" width="480">

## What it shows

- **Map:** the ship's map, always open. The rooms you have been in, the one you are in with Viridian in it, and the teleporters you reached. The room's name is on top. Beside the map are your crew, trinkets, deaths and time. Tap a room you have been in to see its name and how often you died there since you loaded.
- **Map**, elsewhere in the game: your saves on the title screen; the time to beat, trinkets and deaths in a time trial; the title and your numbers in a level made by a player.
- **Crew:** who is aboard and who is missing.
- **Stats:** trinkets, deaths, time, flips, and the rooms that cost you the most.
- **Setup:** the Hints switch, how far the link got, versions, and the log file.

**Hints** are off until you turn them on in Setup. They mark on the map where trinkets are that you have not found. Without them the map marks what the game's own map does, and where you got the trinkets you have.

It only reads. Saves, settings, achievements and the game's own files are never changed. Names of rooms are noted as you walk in; a room you were in before you installed this has none until you come back.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of the game, 2.4.3 or 2.4.4, as its **Windows** version (under Proton). The Linux version does not work with this companion.

## Install

1. Back up your save: copy the folder `VVVVVV` in the `Documents` of the game's Windows folder (`steamapps/compatdata/70300/pfx/drive_c/users/steamuser/Documents`).
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- vvvvvv
   ```

   No terminal? Download [vvvvvv.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/vvvvvv.ddcompanion) on the handheld.

3. Close the game. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for VVVVVV.
4. Start the game from Steam as always.

To update, do steps 2 and 3 again.

`VVVVVVDS.exe` starts the game, then reads it from outside. It cannot write to the game or your save.

## If something fails

Open an issue with a picture of the Setup screen and `VVVVVVDS/VVVVVVDS.log` from the game's folder. Copy the log before the next start, which empties it.

## Undo

Close the game and turn the companion off in DroidDeck. The game starts directly again and the `VVVVVVDS` folder is deleted. If the folder is still there, delete it by hand; no game file is in it.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. `game-src/build.sh` builds the helper after a change to `game-src/` (needs mingw-w64). For the preview with the game's own pictures, copy `data.zip` and `fonts/` from the game's folder into `game-files/`; without them the page draws its own, which is also a state to look at.

Sources and licences: [NOTICES.md](NOTICES.md).
