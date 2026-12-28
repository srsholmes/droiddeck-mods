# Terraria companion

Your explored map, always open on the bottom screen, with your bag, what you can craft here, and what to prepare for next.

Version 0.1.0 runs on the Thor (tested 28 December 2026 with a new character on a large world); 0.1.1 has only been checked on a Mac. Crafting with real materials, underground, bosses, multiplayer and long sessions are not tested yet. Follow [docs/device-test.md](docs/device-test.md) the first time.

| Screen   | Shows                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------- |
| **Map**  | what you explored, around you; drag, zoom, back to me. Townsfolk, start, bed, where you died, effects, events |
| **Bag**  | hotbar and bag as in the game, what runs low, coins, ammo. Tap a thing for its name                           |
| Craft    | from Bag: everything you can make at this very place, real upgrades first                                     |
| **Next** | the next boss with your numbers against suggested ones, bosses beaten, who has no room                        |
| More     | the wrench: spoiler and clock switches, and how far the connection got                                        |

It only reads. Nothing in your world, bag or save changes, and it presses nothing for you. Suggested boss numbers and tips are our opinion.

- **Spoilers**: bosses you have not met have no name and no picture. "Show what is ahead" in More changes that.
- **Clock**: as in the game, only with a watch. More can change that too.
- **On a server**: only your own life, bag, crafting and explored map. No bosses, no townsfolk, no chests.

## Install and undo

Turn the companion on in DroidDeck. It adds `DroidDeckTerraria.exe` and the folder `DroidDeckTerraria/` to the game's folder, and DroidDeck then starts that program instead of `Terraria.exe`. It loads the untouched game and runs it. Turn the companion off and both are gone.

After a Steam update it keeps working, or the part that no longer fits turns itself off and More names it.

## Working on it

`bun run check` here after every change. To see the game's art in the preview, put your own copy of the game's `Content` folder in `game-files/` (git-ignored) and add `"files":true` to a fixture's `hello` line for the moment.

The game side is C#: `game-src/build.sh` says what it needs, builds the launcher, and tests it with a stand-in game. How and why it works this way: [docs/plan.md](docs/plan.md).
