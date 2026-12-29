# My Game

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version of My Game (480).

**Status: 0.1.0, never ran on the Thor.** What was tested on the Mac, and what is still unproven.

<!-- Taken on the Thor with the game running, no account names in them. "bun run companion both <top.png> <bottom.png>" makes the first; more of the bottom screen may follow:

## Screenshots

<img src="docs/screenshots/both-screens.jpg" alt="My Game on both screens: the game above, the map below" width="480">

<img src="docs/screenshots/map.jpg" alt="The map, with the rooms you have seen" width="400">
-->

## What it shows

- **Run:** health, gold and where you are.
- **Setup:** how far the link got, versions, and the log file.

It only reads. Saves, achievements and the game's own files are never changed.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of the game. Which builds are known to work.

## Install

1. Back up your save. Say here which folder to copy.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- my-game
   ```

   No terminal? Download [my-game.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/my-game.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for My Game.
4. Start the game and load a save.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with a picture of the Setup screen and the log. Say here which file that is.

## Undo

Turn the companion off in DroidDeck. That removes `mods/my-game-companion` from the game's folder. Say here what stays behind, and that it does nothing.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. How to build the game side, and what that needs.

Licences: [NOTICES.md](NOTICES.md).
