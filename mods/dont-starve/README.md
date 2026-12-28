# Don't Starve

The second screen answers the four questions you keep opening menus for: what do I deal with next, what rots first, what can I cook, what can I make.

**Status: 0.1.0 ran on the Thor on 28 December 2026, on the first day of a new world, at the same 60 fps as without it; 0.1.3 has not yet.** New in 0.1.3: meters that round as the game's do, no warning of the dark under a full moon, and the days left in the first season of worlds that end in one season. Night, later seasons, the crock pot, spoiled food and long worlds are not tested yet.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Don't Starve on both screens: dusk above, the warning before dark below" width="480">

<img src="docs/screenshots/now.jpg" alt="Health, hunger and sanity, the clock and the season" width="400">
<img src="docs/screenshots/food.jpg" alt="Food in the order it rots, and the best dish" width="400">

## What it shows

- **Now**: health, hunger and sanity, the clock, day, moon, warmth and season, and on top the one thing to deal with next. Before dark: do you carry a light, or what does a torch still need.
- **Food**: how many days you can live on what you carry, when each thing rots, and the best crock pot dishes from it.
- **Craft**: what you can make this moment, and exactly what the rest is short of.
- Tap the season for a **packing list** for the next one. A season new to this world is not named until you ask.

Read only: no item, world or save is changed. For the base game (Steam 219740). With an expansion on, the crock pot helper says it knows only the base game's dishes, and no next season is announced. Don't Starve Together is a different game and is not supported.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of Don't Starve (219740), the Windows build. Made for Steam build 12527201.

## Install

1. Back up your saves: copy Steam's folder `userdata/<your number>/219740/remote` somewhere safe.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- dont-starve
   ```

   No terminal? Download [dont-starve.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/dont-starve.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Don't Starve.
4. Start the game from DroidDeck. It warns that a mod is switched on: that is this companion, choose **I understand**.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with a picture of the page and the lines with `droiddeck-companion` from the game's log.

## Undo

Turn the companion off in DroidDeck. That removes `mods/droiddeck-companion` from the game's folder and puts your own `mods/modsettings.lua`, which switches the mod on, back as it was. The game itself writes the names of active mods into a save; that does nothing.

## Working on it

A small Lua mod in the game's `mods` folder listens on `127.0.0.1:27475`, and DroidDeck connects to it. It never reads anything from a connection, and with nobody connected it reads nothing in the game either. Three errors in a row in the dishes, recipes or bags turn off that part; in anything else it stops for good; the game goes on. Its messages are in the game's own log, `Documents/Klei/DoNotStarve/log.txt` in the game's own Windows folder (Steam's `compatdata/219740/pfx/drive_c/users/steamuser`).

```sh
bun run check                                     # types, manifest, fixtures, page
luajit game-src/pretend-game.lua selftest         # the Lua mod against a pretend game
luajit game-src/pretend-game.lua fixture day      # the mod's own output, as in fixtures/day.jsonl
```

The fixtures are what the Lua mod really sends when it runs against `game-src/pretend-game.lua`, not hand-written lines; only a `{"tap": ...}` line at the end, which opens a tab, is ours. Copy the game's `data/images`, `data/anim` and `data/fonts` to `game-files/data/` and add `?art` to the preview to see the real pictures; that folder is git-ignored.

Licence: MIT, see [NOTICES.md](NOTICES.md).
