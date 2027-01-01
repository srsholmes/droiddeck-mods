# Brotato

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version of Brotato (1942280).

**Status: 0.1.0 ran on the Thor** on 31 December 2026, with Brotato 1.2.0.8. The game loaded the scripts and the pictures came. All 16 stats, a level-up, a bought weapon, the sets, prices and materials matched the game. A wave ran at 59.9 frames a second, with one frame over 28 ms in 16 seconds. On a Windows PC, on 1 January 2027, crates, combining weapons, four characters that change the rules, waves 19 to 21 with Endless, and a game for two players matched the game too. Not tried: those on the Thor, and three or four players. On 1 January 2027 the fixed build ran on the Thor at 60 frames a second: the highlighted level-up card follows the game's cursor, and the stats, the shop and the wave matched. Seen with one player only.

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="Brotato on both screens: the shop above, what each offer does to your stats below" width="480">

## What it shows

The page follows the game: the shop when there is something to choose, your stats while you fight.

- **Shop:** every item, weapon and level-up side by side, with what each stat will be after you take it and how much that changes. Weapons also show whether they make a pair, whether there is a slot, and what their set gains. The one under the game's cursor is lit. Tap one for everything about it. Crates open here too.
- **Stats:** every stat at once, with its limit where it has one. Tap one and the game's own words say what it does at that value. Curse and evolution show up when you play with their DLC.
- **Build:** your weapons with their tier, what your sets bring and what one more weapon would add, and every item. Tap one for its effects.
- **Setup:** how far the link got, versions, and the log file.

The numbers of an offer are what it adds directly. Where an effect is more than a plain number, or adds to something the game has a sentence for, the game's own text is shown instead. In a game for several players the page shows the first one.

It only reads. Saves, settings, achievements and the game's own files are never changed.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of Brotato, with or without its DLC. Written against 1.2.0.7, and run with 1.2.0.8. It looks for the parts of the game that it needs. When an update has moved one of them, it reads nothing and says so.

## Install

1. Back up your save: the folder `AppData/Roaming/Brotato` of the game's Windows user.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- brotato
   ```

   No terminal? Download [brotato.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/brotato.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Brotato.
4. Start the game and continue or start a run.

It puts a file `override.cfg` and a folder `droiddeck-companion` next to `Brotato.exe`. If you already have an `override.cfg` of your own there, keep a copy of it first.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with a picture of the Setup screen and the log, `droiddeck-companion/companion.log` in the game's folder. An empty file means that the game did not load the scripts. No pictures on the page means that `Brotato.pck`, or parts of it, could not be read; Setup says why, and everything else goes on.

## Undo

Turn the companion off in DroidDeck. That removes `override.cfg` and the folder `droiddeck-companion`, with the scripts and the log, from the game's folder.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. There is nothing to compile: the game side is a handful of Godot 3 scripts.

- `game/override.cfg` adds one script to the start of the game. Godot reads such a file next to every exported game
- `game/droiddeck-companion/` is that script and its parts: `read.gd` reads the run, `link.gd` sends it, `safe.gd` is how they look at anything of the game's
- `game-src/pretend-game/` has the few parts of Brotato that they read, written for the tests: the names of fields and stat keys are the game's, every item, number and sentence is made up. `game-src/play.ts` runs the scripts in it. `bun game-src/play.ts all` writes the fixtures. It needs Godot 3.6 or newer: `GODOT3=<path>`
- `src/art/` reads pictures from the player's own `Brotato.pck`, one part of the file at a time. Where the device only gives whole files, the page goes without pictures. For the preview, put yours into `game-files/`

Licences: [NOTICES.md](NOTICES.md).
