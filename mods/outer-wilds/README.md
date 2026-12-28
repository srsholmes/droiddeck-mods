# Outer Wilds companion

A DroidDeck bottom-screen companion for the Steam version (app 753640), with or without Echoes of the Eye.

**Status: built and tested on a Mac. It has never run on the Thor.**

## What it shows

- **Log:** your ship log, always open. As the rumour map, by planet, or as **loose ends**: places you have heard of but never visited, and places the game marks as unfinished. Tap a card for its photo and your notes.
- **Planets:** where the planets your log knows are right now, with you and your ship.
- **Ship:** what is broken, and what is left in the tanks and in your suit.
- **More:** one switch, the time since you woke up (off until you want it), and how the connection is doing.

**No spoilers.** It shows what your own ship log shows, and nothing else. It never says that something is missing, not even how many. The mod filters inside the game, so nothing undiscovered reaches the page or the disk.

One thing is easier than in the game: you can read the log away from the ship.

It only reads. Saves, achievements and the game's own files are never changed.

## Install

1. Back up your saves: [docs/device-test.md](docs/device-test.md), step 1.
2. Import `outer-wilds-<version>.ddcompanion` in DroidDeck and turn it on for Outer Wilds.
3. Start the game. DroidDeck adds [BepInEx](https://github.com/BepInEx/BepInEx) 5.4.23.6, the mod loader. The first start takes longer.
4. Load an expedition. Photos and planets appear one by one: they are copied from your own game as you play.

Already playing with mods from the Outer Wilds Mod Manager? Those use another loader, OWML. Both together were not tested.

## Undo

Turn the companion off in DroidDeck. That removes the mod, the copied pictures and BepInEx. BepInEx may leave `BepInEx/config`, `BepInEx/cache` and `LogOutput.log`; they do nothing and can be deleted.

## Build

`bun run check` and `bun run pack` here build the page and the package. After changing C# code, run `game-src/build.sh`; it needs a .NET SDK, BepInEx and your own copy of the game's `Managed` folder. A test fails if the DLL does not match its source.

Tests, fixtures and pictures in this folder use invented places. Please keep it that way. Only `game-src/plugin/HiddenPlaces.cs` names something a player should find out alone.

Licences: [NOTICES.md](NOTICES.md). Plan and reviews: [docs/plan.md](docs/plan.md).
