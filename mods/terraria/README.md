# Terraria

[← All companions](../../README.md#the-companions)

Your explored map, always open on the bottom screen, with your bag, what you can craft here, and the bosses and people of your world. It also says what the next boss takes and what is better than yours to craft; a switch turns these hints off.

**Status: 0.1.4. It ran on the Thor on 29 December 2026**, with a new character, at 59.5 to 60 frames a second: map, bag, hearts, mana, the next boss and the way back to where you died match the game. Hiding the map, life and mana on the game's own screen works through hits, death, the inventory, the full map and leaving the world, they come back when asked, and the game's own settings stay as they were. Not tested yet: crafting with real materials, underground, bosses, multiplayer and long sessions.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Terraria on both screens: a forest by day above, its map with hearts and mana below" width="480">

<img src="docs/screenshots/clean-screen.jpg" alt="The same place with the map, life and mana only on the bottom screen" width="480">

In the second picture, the map, life and mana are only on the bottom screen. You choose that in Setup.

## What it shows

| Screen    | Shows                                                                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Map**   | what you explored, around you; drag, zoom, back to me. Townsfolk, start, bed, where you died, effects, events                                    |
| **Bag**   | hotbar and bag as in the game, what runs low, coins, ammo. Tap a thing for its name                                                              |
| Craft     | from Bag: everything you can make at this very place, by kind                                                                                    |
| **Next**  | the next boss and which are done, who lives here and who needs a room. With hints off this is **World**: the bosses you have met, and the people |
| **Setup** | the wrench: the hints switch, what shows where, and how far the link got                                                                         |

**Hints** are on. Turn them off in Setup to see only what the game has shown you; the choice is kept. They add:

- **Next** in place of World: the next boss with your numbers against suggested ones, how to call it and a tip, and who else would move in. Numbers and tips are our opinion.
- in Craft, what is better than yours comes first, with the difference
- two finer switches, both off at first: **Show what is ahead** names bosses and people you have not met; **Always show the time** needs no watch

**Where to show it**, in Setup: the map, and life with mana, can each be on both screens, only on top or only here. Both start on both. Without the map here, its tab becomes **Now**: your effects, events and the way home.

It changes nothing in your world, bag, save or the game's settings, and it presses nothing for you. If you choose it in Setup, it hides those parts of the game's own display while the companion is connected. They come back by themselves within 15 seconds when the page is gone.

- The game's Map Style key still works: a map you call back with it stays, until you choose Both and then Bottom again.
- While the game's own options are open, life and mana show, so you can pick another style for them.
- Breath, effects and the hotbar always stay on top.

- A boss you fought and lost to is known until you close the game.
- **On a server**: only your own life, bag, crafting and explored map. No bosses, no townsfolk, no chests.

## Screenshots

<!-- Taken on the Thor with the game running, no account names in them:
![Your explored map, around you](docs/screenshots/map.png)
![Hotbar and bag as in the game](docs/screenshots/bag.png)
![The next boss, your numbers against suggested ones, with Hints on](docs/screenshots/next.png)
-->

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of Terraria. Made for 1.4.6.2; after an update it keeps working, or the part that no longer fits turns itself off and Setup names it.

## Install

1. Back up your saves: the `Terraria` folder with `Players` and `Worlds`, in `Documents/My Games` of the game's Windows folder.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- terraria
   ```

   No terminal? Download [terraria.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/terraria.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Terraria.
4. Start the game and enter a world.

To update, do steps 2 and 3 again.

It adds `DroidDeckTerraria.exe` and the folder `DroidDeckTerraria/` to the game's folder, and DroidDeck then starts that program instead of `Terraria.exe`. It loads the untouched game and runs it.

## If something fails

Open an issue with a picture of the Setup screen (the wrench) and `DroidDeckTerraria/companion.log` from the game's folder. Copy the log before the next start, which empties it.

## Undo

Turn the companion off in DroidDeck. That removes `DroidDeckTerraria.exe` and `DroidDeckTerraria/`; `Terraria.exe` was never changed.

## Working on it

`bun run check` here after every change, `bun run pack` for the package. To see the game's art in the preview, put your own copy of the game's `Content` folder in `game-files/` (git-ignored) and add `"files":true` to a fixture's `hello` line for the moment.

The game side is C#: `game-src/build.sh` says what it needs, builds the launcher, and tests it with a stand-in game. Licences: [NOTICES.md](NOTICES.md).
