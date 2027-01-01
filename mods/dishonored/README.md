# Dishonored

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version of Dishonored (205100).

**Status: 0.1.0, ran on the Thor on 31 December 2026** with the Steam build of February 2022: the game starts through it, its values are all where expected, and the first mission's name, painting and goals, health, mana, the main menu and loading another save were the same as in the game. On a Windows PC, on 1 January 2027, buying powers, wearing a bone charm, gear, picking things up, goals, and loading a save matched the game in the High Overseer mission, and the names and pictures of the prison, the pub and the Flooded District were right too. Each was started directly, not reached by playing. Keys with the game's own text, and the counts of runes, bone charms, shrines, paintings, coins and hostiles killed behind Hints, were right there too, and so was a blueprint on its own shelf. Not tried yet: the counts of alarms, bodies and civilians, the counts against the game's end screen, and long sessions.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Dishonored on both screens: the game above, the mission below" width="480">

## What it shows

- **Mission:** its name and painting, your goals and tasks as in the journal, health, mana, elixirs, runes and coins.
- **Powers:** all ten with their level. Tap one for what it does, its mana, and what the next level costs and adds.
- **Charms:** the bone charms you wear and those in the bag, with what each does.
- **Gear:** ammunition, gadgets, mission items, blueprints, keys and what Piero built. Tap one for what it is for.
- **Setup:** which parts work, and why one doesn't.

**Hints** are off until you turn them on, on the Setup tab. They add two counts the game keeps for its end screen: kills, alarms and bodies found so far, and how many runes, bone charms, coins, shrines and paintings the mission holds. Never where they are.

It only reads. Saves, settings, achievements and the game's own files are never changed.

## Limits

- Only Corvo's story. In the add-ons with Daud it says so and shows nothing. Dunwall City Trials are untested.
- What powers and ammunition do is told in English, whatever the game's language.
- Chaos is not shown.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of the game, build of February 2022. On any other it says so and reads nothing.

## Install

1. **Back up your save**: the folder `userdata/<your Steam number>/205100/remote` in Steam's own folder, with files such as `Dishonored0.sav` and `DisAutoSave0.sav`. Copy it somewhere safe. The folder `SaveData` under `My Games` holds no saves.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- dishonored
   ```

   No terminal? Download [dishonored.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/dishonored.ddcompanion) on the handheld.

3. Close the game. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Dishonored.
4. Start the game from Steam as always and load a save.

To update, do steps 2 and 3 again.

`DISHDS.exe` starts the game, then reads it from outside. It opens the game for reading only.

## If something fails

Open an issue with a picture of the Setup screen and `Binaries/Win32/DISHDS/DISHDS.log` from the game's folder. Copy the log before the next start, which empties it.

## Undo

Close the game and turn the companion off in DroidDeck. The game starts directly again and the folder `Binaries/Win32/DISHDS` is deleted. If it is still there, delete it by hand; no game file is in it.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. After a change to `game-src/`, run `game-src/build.sh` (needs mingw-w64). For a preview with the game's pictures, put your own copy's `UI_Powers_Large.upk`, `UI_ItemIcons_Large.upk`, `UI_Mission_Large.upk`, `RPG.int` and `DishonoredGame.int` in `game-files/`, in the same folders as in the game; never commit them.

Licences: [NOTICES.md](NOTICES.md).
