# Don't Starve

[← All companions](../../README.md#the-companions)

Your meters, the clock, your food and what you can make, always open on the second screen. It also says what to deal with next and what to cook; a switch turns these hints off.

**Status: 0.1.4. It ran on the Thor on 29 December 2026**, in a new world, at 60 frames a second: the clock, the meters, the warning before dark and what a torch still needs match the game. Hiding the clock and the meters on the game's own screen works through day, dusk and night, an attack, death, pause and loading, and they come back when asked. On a Windows PC, on 1 January 2027, the crock pot, spoiling food, sleeping in a tent, winter and its end, insanity, death, going down into the caves and climbing back up, worlds where one season lasts for good, and day 120 (skipped ahead to, not played) matched the game too. Not tested yet: the seasons of the expansions, and a long world played for real. On 1 January 2027 the fixed build ran on the Thor at 60 frames a second: at night beside a campfire the page no longer tells you to stay in the light, a few steps into the dark it does, and back at the fire it stops. Seen in an edited copy of a new world.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Don't Starve on both screens: dusk above, the warning before dark below, with Hints on" width="480">

<img src="docs/screenshots/clean-screen.jpg" alt="Don't Starve with the clock and the meters only on the bottom screen, with Hints on" width="480">

In the second picture, the clock and the meters are only on the bottom screen. You choose that in Setup.

<img src="docs/screenshots/now.jpg" alt="Health, hunger and sanity, the clock and the season, with Hints on" width="400">
<img src="docs/screenshots/food.jpg" alt="Food in the order it rots, and the best dish, with Hints on" width="400">

## What it shows

- **Now**: health, hunger and sanity, the clock, day, season and what you hold or wear. The moon while it is up, and the cold once the game shows it.
- **Food**: the food in your bags and how fresh each is, as on the game's own slots.
- **Craft**: what you can make this moment, and exactly what the rest is short of.
- **Setup** (the gear): the Hints switch, what shows where, versions and the log.

**Hints** are on. Turn them off in Setup to see only what the game itself shows; the choice is kept. They add:

- on Now, the one thing to deal with next. Before dark: do you carry a light, or what does a torch still need
- how long you last on your hunger, the days left in the season, and the moon and warmth at all times
- on Food, how many days you can live on it, when each thing rots, and the best crock pot dishes from it
- tap the season for a **packing list** for the next one. A season new to this world is not named until you ask

**Where to show it**, in Setup: the clock, and the three meters, can each be on both screens, only on top or only here. Both start on both. What is only here is on every page, as a slim strip above it.

It changes nothing in your items, world or save. If you choose it in Setup, it hides those parts of the game's own display while the companion is connected. They come back by themselves within 15 seconds when the page is gone. The red edge of the screen when you are hurt always stays, and so do Woodie's log meter and, in the expansions, how wet you are. In the caves the game has no clock of its own to hide.

For the base game (Steam 219740). With an expansion on, the crock pot helper (Hints) says it knows only the base game's dishes, and no next season is announced. Don't Starve Together is a different game and is not supported.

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

A small Lua mod in the game's `mods` folder listens on `127.0.0.1:27475`, and DroidDeck connects to it. Of what comes in, only one short command counts: which of the two parts to hide. With nobody connected it reads nothing in the game either. Three errors in a row in the dishes, recipes, bags or the hiding turn off that part; in anything else it stops for good; the game goes on. Its messages are in the game's own log, `Documents/Klei/DoNotStarve/log.txt` in the game's own Windows folder (Steam's `compatdata/219740/pfx/drive_c/users/steamuser`).

```sh
bun run check                                     # types, manifest, fixtures, page
luajit game-src/pretend-game.lua selftest         # the Lua mod against a pretend game
luajit game-src/pretend-game.lua fixture day      # the mod's own output, as in fixtures/day.jsonl
```

The fixtures are what the Lua mod really sends when it runs against `game-src/pretend-game.lua`, not hand-written lines; only a `{"tap": ...}` line at the end, which opens a tab, is ours. Copy the game's `data/images`, `data/anim` and `data/fonts` to `game-files/data/` and add `?art` to the preview to see the real pictures; that folder is git-ignored.

Licence: MIT, see [NOTICES.md](NOTICES.md).
