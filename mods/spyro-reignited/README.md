# Spyro Reignited Trilogy

[← All companions](../../README.md#the-companions)

![Spyro Reignited Trilogy on the top screen; below it the companion with the gems left in the level, the dragon eggs found and the lives](docs/screenshots/both-screens.jpg)

Bottom-screen companion for the Steam version of Spyro Reignited Trilogy (996580), for all three games.

**Status: 0.1.3, tested on the Thor** with the Steam version and a played save of all three games: the numbers were compared with the game's own guidebook.

## What it shows

- **Level:** what is left where you are. The gems still to find, large; a place in the wall for every dragon, egg, orb and talisman, lit when you have it, with the names of the dragons you freed and of who came out of the eggs; your lives. In a flight level: the prizes and your best time.
- **Guidebook:** every world and level of the game you play, with what you found in each, a seal on those you finished, and the totals with your skill points. **Still to do** leaves out what is finished.
- **Setup:** the switch for hints, how far the link got, versions, and the log file.

It follows you from one game of the trilogy to another, and counts only the save you play. Places you have not visited yet have no name until you turn on **Hints**. It does not say where something is: the game's save only knows what you have found.

The gems of a flight level come with its five prizes, a fifth with each. Those of a game's bonus level join the total once you have been there, as in the game's guidebook.

It only reads. Saves, achievements and the game's own files are never changed.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game, the one whose program takes 0x3A38000 bytes in memory. On another one nothing is read, and the page says so.
- The game must start without the companion first. On the Thor it does without launch options; under Proton on a PC some people need `OPENSSL_ia32cap=:~0x20000000 %command%`.

## Install

1. Back up your saves: the files `FalconSave.*.sav`. Steam keeps them in `userdata/<your number>/996580/remote/Falcon/Saved/SaveGames` in its own folder.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- spyro-reignited
   ```

   No terminal? Download [spyro-reignited.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/spyro-reignited.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Spyro Reignited Trilogy.
4. Start the game, choose one of the three and load a save.

To update, do steps 2 and 3 again.

## If something fails

- **No numbers, or Setup shows a step that failed:** send a picture of the Setup screen and `SPYRODS/SPYRODS.log` from the game's folder.
- **"Which save is this?":** you have more than one save of this game, and the companion could not see which one is played. Please send the log.
- **The game does not start:** turn the companion off and check that it starts again.

## Undo

Turn the companion off in DroidDeck. The game starts by itself again and the folder `SPYRODS` is removed. If something is left in it, delete it: the game never looks there.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. `game-src/build.sh` builds the helper and needs mingw-w64 (`brew install mingw-w64`).

- DroidDeck starts `SPYRODS/SPYRODS.exe` in place of `Spyro.exe`. It starts the game, reads its memory from outside and never writes to it.
- `game-src/fields.h` has everything that is known about the game's memory, `game-src/ue.c` finds the fields by their names, `game-src/game.c` reads the save and sends it.
- `src/data/levels.ts` says how much there is in each level, by the number in the level's name.
- The pictures in `src/images/` are made by `scripts/art.py` and `scripts/skies.py`, with Blender: `blender -b -P scripts/art.py -- src/images`.

Licences: [NOTICES.md](NOTICES.md).
