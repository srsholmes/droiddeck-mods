# FINAL FANTASY VII

A second screen for FINAL FANTASY VII on the AYN Thor, in DroidDeck.

**Status: 0.1.7, not run on the Thor yet. 0.1.5 ran there on 28 December 2026:** it started through 7th Heaven and showed the map, the world map and the page now called Setup. In real fights (Devil Ride and two Kalm Fangs, two Custom Sweepers) HP and MP matched the game, the tips were right and every enemy could be tapped. Turning it off removed both files. The word Limit shows for whoever has a full bar and goes away once it is used. Longer play and boss fights are not tested on it yet.

## What it shows

- **Map:** the painted scene you stand in, with you, the exits, save points and things still to take. An exit gets its name once you have been there. It warns when something nearby in the story closes for good.
- **Fight:** the enemy's HP and weak point, the best spell your party has for it, what it resists, steals and drops, and your party's HP and turn gauges.
- **Setup:** how far the start got, step by step.

It only reads. It never writes to the game or its saves.

## Needs

- The Steam game (app 3837340), English, **started through 7th Heaven**. The stock game is a different program: there the page only waits.
- DroidDeck with bottom-screen companions.

## Install

1. Copy `ff7/workingdir/save` somewhere safe.
2. Put `ff7-ds-0.1.7.ddcompanion` in `Download/DroidDeck/Companions` and import it under **All companions**.
3. Choose it in the game's settings, **Bottom-screen companion**. Leave the launch option as it is, and start the game.

What to check the first time, and what the log means: [docs/device-test.md](docs/device-test.md).

## Undo

Close the game and set **Bottom-screen companion** to **Off**. `msacm32.dll` and `ff7-companion.log` must then be gone from `ff7/workingdir`; delete them if not.

## Working on it

`bun run check` tests it and `bun run pack` makes the package. After a change in `game-src/`, run `game-src/build.sh` first (needs mingw-w64). How it works, and why: [docs/plan.md](docs/plan.md).

## Licence

GPL-3.0-or-later, unlike the shared packages of this repository: see [NOTICES.md](NOTICES.md). No game files or art are included.
