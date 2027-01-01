# BioShock Remastered

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version of BioShock Remastered (409710).

**Status: 0.1.0, tested on the Thor.** In the first level: starting the game through it, the map, goals, health, EVE, first aid kits, EVE hypos, the wrench, a plasmid, radio calls, saving, loading and dying. In a later level, with edited copies of a save: the map, goals with their parts, dollars, ADAM, six guns with their ammunition and the list of audio diaries, each next to the game's own screens. Tonics and other plasmids showed what was in the save, but were not compared with a Gene Bank. Picking up a diary while playing was not tried.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="BioShock Remastered on both screens: the game above, the map below" width="480">

<img src="docs/screenshots/goals.jpg" alt="Map: the open goal and what the game says about it" width="400">
<img src="docs/screenshots/genes.jpg" alt="Genes: Electro Bolt in the first plasmid slot, and what it does" width="400">
<img src="docs/screenshots/radio.jpg" alt="Diaries: the radio messages so far, one of them open to read" width="400">

## What it shows

- **Always:** health and EVE, first aid kits and EVE hypos, dollars and ADAM.
- **Map:** the game's own map with the rooms you have been in, the one you are in lit up, and your goal. Tap **Near** for the part around you, or the goal for all open goals of the place you are in and what the game says about them.
- **Weapons:** the one in your hand with what is loaded, and for every weapon each kind of ammunition you have found.
- **Genes:** plasmids and tonics in their slots, and those you own but don't use. Tap one for what it does.
- **Diaries:** every audio diary and radio call you have received, to read again.
- **Setup:** which parts work, and why one doesn't.

**Hints** are off until you turn them on, on the Setup screen. They add the game's own hint for a goal, where it has one, and how many rooms of the place you have not seen. Never which.

It only reads. Saves, settings, achievements and the game's own files are never changed.

## Limits

- The map lights the room you are in, not where in it you stand.
- Research, weapon upgrades and the challenge rooms are not shown.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of the game, build of December 2026. On any other it says so and reads nothing.

## Install

1. **Back up your save**: the folder `Documents/BioshockHD/BioShock/SaveGames` of the game's Windows user. In Steam's own folder that is under `steamapps/compatdata/409710/pfx/drive_c/users/steamuser`. Copy it somewhere safe.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- bioshock
   ```

   No terminal? Download [bioshock.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/bioshock.ddcompanion) on the handheld.

3. Close the game. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for BioShock Remastered.
4. Start the game from Steam as always and load a save.

To update, do steps 2 and 3 again.

`BIOSDS.exe` starts the game, then reads it from outside. It opens the game for reading only.

## If something fails

Open an issue with a picture of the Setup screen and `Build/Final/BIOSDS/BIOSDS.log` from the game's folder. Copy the log before the next start, which empties it.

## Undo

Close the game and turn the companion off in DroidDeck. The game starts directly again and the folder `Build/Final/BIOSDS` is deleted. If it is still there, delete it by hand; no game file is in it.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. After a change to `game-src/`, run `game-src/build.sh` (needs mingw-w64). For a preview with the game's pictures, put your own copy's `sharedlibrary.swf`, `mapsPC.swf` and `fonts.swf` in `game-files/ContentBaked/pc/FlashMovies/`; never commit them. `packages/bioshock` reads these files.

Licences: [NOTICES.md](NOTICES.md).
