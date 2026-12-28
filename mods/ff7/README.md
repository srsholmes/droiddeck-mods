# FINAL FANTASY VII

A second screen for FINAL FANTASY VII on the AYN Thor, in DroidDeck.

**Status: 0.1.7, not run on the Thor yet. 0.1.5 ran there on 28 December 2026:** it started through 7th Heaven and showed the map, the world map and the page now called Setup. In real fights (Devil Ride and two Kalm Fangs, two Custom Sweepers) HP and MP matched the game, the tips were right and every enemy could be tapped. Turning it off removed both files. The word Limit shows for whoever has a full bar and goes away once it is used. Longer play and boss fights are not tested on it yet. The **Hints** switch has not run on the Thor.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="FINAL FANTASY VII on both screens: Wall Market above, its map below, with Hints on: all exits" width="480">

<img src="docs/screenshots/fight.jpg" alt="A fight with Hints on: the enemy, a tip, what to steal, and the party" width="400">

Both pictures show what the page tells with **Hints** on.

## What it shows

- **Map:** the painted scene you stand in, with you, your gil, and the exits to places you have been, by name.
- **Fight:** who you are fighting, and your party's HP, MP, turn gauges and Limits.
- **Setup:** the Hints switch, and how far the start got, step by step.

**Hints** are off until you turn them on, on the Setup page or by tapping "Hints are off". The choice is remembered. They add:

- **Map:** things still to take, save points and every exit, and a warning when something nearby in the story closes for good.
- **Fight:** the enemy's HP and weak point, the best spell your party has for it, what it resists, how hard a hit from behind is, and what it holds to steal, drop or morph into.

It only reads. It never writes to the game or its saves.

## Needs

- The Steam game (app 3837340), English, **started through 7th Heaven**. The stock game is a different program: there the page only waits.
- DroidDeck with bottom-screen companions.

## Install

1. Copy `ff7/workingdir/save` somewhere safe.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- ff7-ds
   ```

   No terminal? Download [ff7-ds.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/ff7-ds.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for FINAL FANTASY VII.
4. Leave the launch option as it is, and start the game.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with a picture of the waiting or Setup screen and `ff7/workingdir/ff7-companion.log`. If the log has only its first line, the game did not load `msacm32.dll`.

That the companion has no picture in DroidDeck's list is expected: Steam keeps the picture of this game somewhere else.

## Undo

Close the game and set **Bottom-screen companion** to **Off**. `msacm32.dll` and `ff7-companion.log` must then be gone from `ff7/workingdir`; delete them if not.

## Working on it

`bun run check` tests it and `bun run pack` makes the package. After a change in `game-src/`, run `game-src/build.sh` first (needs mingw-w64).

## Licence

GPL-3.0-or-later, unlike the shared packages of this repository: see [NOTICES.md](NOTICES.md). No game files or art are included.
