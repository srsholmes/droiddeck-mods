# Dead Cells

[← All companions](../../README.md#the-companions)

Your run and a map that fills in as you explore, on the bottom screen. It also shows the timed doors you can still make; a switch turns these hints off.

**Status: 0.1.6. Played on the Thor on 28 December 2026**, with game version 35, without problems; an earlier version was measured there at 60 fps. Tested on a Windows PC on 1 January 2027, same game version, with edited saves: a boss (the Concierge), death, a curse, mutations, and the end of a run up to the start of the next. Not tried yet: most other bosses and long sessions.

## Screenshots

Taken with **Hints** on, as installed.

<img src="docs/screenshots/both-screens.jpg" alt="Dead Cells on both screens: the game above, the run with its gear below" width="480">

<img src="docs/screenshots/map.jpg" alt="The level map, filling in as you explore" width="400">
<img src="docs/screenshots/doors.jpg" alt="How long the timed doors stay open" width="400">

## What it shows

- **Run**: health, stats, gear, gold, cells, flask and time.
- **Map**: rooms appear as you enter them. What was in one is marked once you leave it.
- **Setup**: how far the connection got, and the switch for hints.

**Hints** are on. Turn them off in Setup to see only your run and the rooms you have been in. They add:

- **Map**: dashed ends where you have not been, and where the exits lead.
- **Run**: the time left for the next timed door.
- **Doors**: how long each timed door still stays open. It names doors you have not found yet, because by then it can be too late.

It only reads the game. It never changes a run or a save.

**Know before you turn it on**

- Steam achievements are off while it is on: the mod loader (DCCM) disables them. They count again once it is off.
- The game uses about 3 GB of memory instead of 1 GB, and the first start takes about a minute.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of Dead Cells (588650). Made for game version 35; another one still runs, and the page says it is not tested.
- A connection the first time: DroidDeck downloads the mod loader and .NET.
- Empty Steam launch options for the game.

## Install

1. Back up your save. DroidDeck's "Export saves" does not find it: copy Steam's folder `userdata/<your number>/588650` and, if it is there, the folder `save` in the game's folder.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- dead-cells
   ```

   No terminal? Download [dead-cells.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/dead-cells.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Dead Cells.
4. Start the game and a run. The first start takes about a minute.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with a picture of the page, `coremod/dead-cells-companion.log` and the newest file in `coremod/logs`, both in the game's folder. Without a `dead-cells-companion.log` the loader never started the mod.

## Undo

Turn the companion off in DroidDeck. That removes what it installed and starts the normal game again. The loader leaves the `coremod` folder in the game's folder, with caches, logs and the art copied from your game, and may leave a `.modded.json` file next to the save. The game ignores both; you can delete them.

## Working on it

`bun run check` here after every change, `bun run pack` for the package. Building and testing the game side, and what that needs: [game-src/README.md](game-src/README.md). Licences: [NOTICES.md](NOTICES.md).
