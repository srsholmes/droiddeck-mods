# My Game

Bottom-screen companion for the Steam version of My Game (480).

**Status: 0.1.0, never ran on the Thor.** What was tested on the Mac, and what is still unproven. What to check first: [docs/device-test.md](docs/device-test.md).

## What it shows

- **Run:** health, gold and where you are.
- **Setup:** how far the link got, versions, and the log file.

It only reads. Saves, achievements and the game's own files are never changed.

## Needs

- DroidDeck on the AYN Thor.
- The Steam version of the game. Which builds are known to work.

## Install

1. Back up your save: [docs/device-test.md](docs/device-test.md), step 1.
2. Add `my-game-<version>.ddcompanion` in DroidDeck and turn it on for My Game.
3. Start the game and load a save.

## Undo

Turn the companion off in DroidDeck. That removes `mods/my-game-companion` from the game's folder. Say here what stays behind, and that it does nothing.

## Working on it

`bun run check` and `bun run pack` here build the page and the package. How to build the game side, and what that needs.

Licences: [NOTICES.md](NOTICES.md). Plan: [docs/plan.md](docs/plan.md).
