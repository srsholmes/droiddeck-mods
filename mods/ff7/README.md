# FINAL FANTASY VII

[← All companions](../../README.md#the-companions)

A second screen for FINAL FANTASY VII on the AYN Thor, in DroidDeck.

**Status: 0.1.8. Boss fights ran on the Thor on 1 January 2027**, four of them from the start, the middle and the end of the game, with edited saves: HP, weak points, what heals it, drops, and bosses in two or three parts match the game, and so do "nothing to steal" and morph in an ordinary fight. No steal attempt succeeded, so the name of a stolen item is not confirmed. Later rooms show their things to take, exits, save points and last chances. Skip film and Music work, and the page stayed connected for 25 minutes of play at about 60 frames a second. Names of spells and items now come from the running game, so they match a mod that renames them; this is newer than 0.1.8. **The Boost page ran on the Thor on 30 December 2026** with FFNx 1.25.2: x4 speed, No fights on the world map, Auto attack and Title screen work, the last by way of the Game Over screen. Voices are not tried: they need a voice mod. **0.1.7 ran there on 29 December:** it starts through 7th Heaven, the painted map and the world map follow you, and in a fight HP, MP and Limit match the game. The **Hints** switch works both ways. The game keeps about 56 frames a second over a change of rooms, 60 otherwise. The word Limit shows for whoever has a full bar and goes away once it is used.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="FINAL FANTASY VII on both screens: Wall Market above, its map below, with Hints on: all exits" width="480">

<img src="docs/screenshots/fight.jpg" alt="A fight with Hints on: the enemy, a tip, what to steal, and the party" width="400">

<img src="docs/screenshots/boost.jpg" alt="The Boost page: speed, No fights, Auto attack and more" width="400">

The first two pictures show what the page tells with **Hints** on.

## What it shows

- **Map:** the painted scene you stand in, with you, your gil, and the exits to places you have been, by name.
- **Fight:** who you are fighting, and your party's HP, MP, turn gauges and Limits.
- **Boost:** the boosters of FFNx as buttons, see below.
- **Setup:** the Hints switch, and how far the start got, step by step.

**Hints** are off until you turn them on, on the Setup page or by tapping "Hints are off". The choice is remembered. They add:

- **Map:** things still to take, save points and every exit, and a warning when something nearby in the story closes for good.
- **Fight:** the enemy's HP and weak point, the best spell your party has for it, what it resists, how hard a hit from behind is, and what it holds to steal, drop or morph into.

## Boost

7th Heaven's graphics driver FFNx has boosters behind Ctrl keys and gamepad shortcuts. **Boost** has them as buttons. Nothing happens without a tap, the tab says **Boost on** while one is on, and after each start of the game they are off again.

- **Speed** from x1.5 to x8, as far as your device can draw the game that fast.
- **No fights:** none at random. Fights of the story come as always.
- **Auto attack:** everybody attacks by themselves.
- **Voices go on:** with a voice mod, spoken lines go on without a button. FFNx has this on from the start.
- **Skip film**, **Music off, on** (while a fight is paused) and **Title screen**, a soft reset that loses what you did not save and so wants a second tap. These press FFNx's own key and need the game's window in front.

It was checked against FFNx 1.25.2. With a version it does not know, the page says "No boosters" and changes nothing.

The companion never writes to your saves or to the game's files. Steam achievements count as always, also with a booster on.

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
