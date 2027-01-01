# Sonic Mania

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version of Sonic Mania (584400), with or without the Encore DLC.

<img src="docs/screenshots/both-screens.jpg" alt="Sonic Mania on both screens: Green Hill 1 above, the map of the act with the way to the nearest giant ring below" width="480">

**Status: 0.1.0, tested on an AYN Thor** in Green Hill 1, a special stage and Time Attack in Chemical Plant 2. The game stayed at 60 fps. On a Windows PC, on 1 January 2027, the change from one act to the next, going into a Special Stage and back, and losing a life were right too. Not tried in the game yet: Encore Mode, bonus stages and a won emerald.

## What it shows

- **Map:** the act around you, drawn from the game's own tiles, always open and following you. What was not on your screen yet stays dark; what you have seen is remembered, for all save slots together. The button with the two bars shows the whole act at once, the other one makes the map larger or smaller.
- **Giant rings:** the way to the special stages, where the Chaos Emeralds are. They are on the map from the start, a used one is grey and crossed out, and an arrow says where the nearest one is and how many screens away. Can be turned off.
- **Star posts and the goal,** once you have seen them.
- **Below the map:** your lives, the seven Chaos Emeralds of your save, and how many rings and points are missing to the next extra life.
- **In special and bonus stages:** your emeralds, large, and your continues.
- **Setup** (the wheel): switches for the giant rings and for **Show all**, which uncovers the whole act; how far the link got, versions, and the log file.

It only reads. Saves, achievements and the game's own files are never changed.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version 1.06.0503 (build 3617885), the newest one. On another build nothing is read, and the page says so.
- About 1 MB in the game's folder for copies of the act's tiles and the game's letters.

## Install

1. Back up your save. It is `SaveData.bin` in Steam's folder `userdata/<number>/584400/remote`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- sonic-mania
   ```

   No terminal? Download [sonic-mania.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/sonic-mania.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Sonic Mania.
4. Start the game and pick a save. The map comes up when an act starts.

To update, do steps 2 and 3 again.

## If something fails

- **The page keeps waiting, or says "No map of this act":** send a picture of the Setup screen and `SMDS/SMDS.log` from the game's folder.
- **The game does not start:** turn the companion off and check that it starts again.

## Undo

Turn the companion off in DroidDeck. The game starts by itself again and the folder `SMDS` is removed. If something is left in it, delete it: the game never looks there.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. `game-src/build.sh` builds the helper and needs mingw-w64 (`brew install mingw-w64`).

- DroidDeck starts `SMDS/SMDS.exe` in place of the game. It starts the game, reads its memory from outside and never writes to it. `game-src/addr.h` has the places in memory, `game-src/pack.c` reads `Data.rsdk`, `game-src/game.c` puts both together.
- For each act the helper copies the act's files out of `Data.rsdk` into `SMDS/act.bin`, and once the letters and icons into `SMDS/art.bin`. `src/art/` decodes them on the page.
- `bun scripts/made-up.ts` writes the fixtures, and an invented act into `game-files/` for the preview. Put the `SMDS/art.bin` of your own install beside it, with the number of the fixtures in bytes 4 to 7, to see the game's letters too.

Licences: [NOTICES.md](NOTICES.md).
