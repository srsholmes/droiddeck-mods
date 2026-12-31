# Final Fantasy XII

[← All companions](../../README.md#the-companions)

Bottom-screen companion for FINAL FANTASY XII THE ZODIAC AGE on Steam (595520).

**Status: 0.1.0, never ran on the Thor and never read the real game.** Everything was tested on a Mac, with an invented game and invented files in the game's formats.

Based on the [FFXII Thor Companion](https://github.com/Cybranfox/ffxii-thor-companion) by Cybranfox (MIT), an Android app of its own. Where the game keeps things, what its files mean and the rules of its map and licence board were found out there.

<!-- Taken on the Thor with the game running, no account names in them. "bun run companion both <top.png> <bottom.png>" makes the first:

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Final Fantasy XII on both screens: the game above, the explored map below" width="480">
-->

## What it shows

- **Map:** the ground you have explored, here and in the places around, with you on it, the game's own symbols and the names of exits you have reached. Above it the place's name and the game's own line about where to go next. Below it the party's HP, and the health bar of the enemy you target.
- **Party:** HP and MP of everyone, also those who wait, and for the one you tap: level, LP to spend, status effects and gear.
- **Gambits:** all three sets of everyone in the game's order, what is off, how many of an item are left, and **none left** where a line does nothing because its item ran out. The game stores changes when you close its Gambits menu, so they show then.
- **Licences:** both boards of everyone: what is owned, what the LP would buy now, what costs too much and what isn't allowed, and why. The number under a name counts what they could buy now. **List** has it sorted by cost, **Whole** shows the full board.
- **Hunts:** the marks you accepted and what the game's journal says about each now.
- **Setup:** how far the link got, which of the game's tables could be read, and the Hints switch.

**Hints** are off until you turn them on in Setup. They add the rest of the map of the place you are in, faintly, with all its exits; level, HP and weaknesses of your target; and the names of licences you can't reach yet.

It does not tell enemies' names, show maps with several floors or the very large ones, or change anything in the game.

## Needs

- DroidDeck with bottom-screen companions.
- Build 1.0.4.0 of the game. On any other build it says so and reads nothing.
- No mod loader. Names and texts are the English ones, whatever language the game is in.

## Install

1. **Back up your save**: copy `steamapps/compatdata/595520/pfx/drive_c/users/steamuser/Documents/My Games/FINAL FANTASY XII THE ZODIAC AGE` somewhere safe. If it is not there, search for `FFXII_000`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- ff12
   ```

   No terminal? Download [ff12.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/ff12.ddcompanion) on the handheld.

3. Close the game. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Final Fantasy XII.
4. Start the game from Steam as always and load a save. The first time, copying the maps and names out of the game's archive takes a while; the rest works meanwhile.

To update, do steps 2 and 3 again.

DroidDeck starts `FF12DS.exe` in place of `FFXII_TZA.exe`. It starts the game, then reads it from outside. It has no code to write into the game, its files or your saves. Maps, names and texts are copied from your own game into `x64/FF12DS/cache/`; none are in the package.

## If something fails

Open an issue with a picture of the Setup screen and `x64/FF12DS/FF12DS.log` from the game's folder. Copy the log before the next start, which empties it.

## Undo

Close the game and turn the companion off in DroidDeck. Steam starts the game itself again and the `x64/FF12DS` folder is deleted. If it is still there, delete it by hand; no game file is in it.

## Working on it

`bun run check` here, and `game-src/build.sh` after a change to `game-src/` (needs mingw-w64). `bun game-src/test/made-up-world.ts` writes the invented game: the fixtures, and `game-files/` for the preview. `uv run src/pictures/make.py` paints the page's own pictures. Sources and licences: [NOTICES.md](NOTICES.md).
