# Hollow Knight companion

A DroidDeck bottom-screen companion for the Steam version (app 367520). Not for Silksong.

**Status: 0.1.0 first ran on the Thor on 2026-12-28; 0.1.1 has not yet.** The mod loads, and the map, position, masks, soul, Geo and shade matched the game, at the same frame rate as without it. Picking up Geo, real charms, a bench save and long sessions are not tested yet.

## What it shows

- **Map:** always open and following you, in the game's own drawings. Only what your own map shows. Masks, soul and Geo above it, your shade marked.
- **Charms:** what you wear, your notches, what each charm you own does and whether it fits.
- **Left to find:** completion, grubs, mask shards and vessel fragments per area you have been to. Places are named only after **Show me where**.
- **More:** the switches (hints; follow only with Wayward Compass, the game's own rule) and how the connection is doing.

It only reads. Saves, achievements and the game's own files are never changed.

## Install

1. Back up your saves: [docs/device-test.md](docs/device-test.md), step 1.
2. Import `hollow-knight-<version>.ddcompanion` in DroidDeck and turn it on for Hollow Knight.
3. Start the game. DroidDeck adds [BepInEx](https://github.com/BepInEx/BepInEx) 5.4.23.6, the mod loader. The first start takes longer.
4. Load a save. The pictures are copied from your own game in the first moments of play.

## Undo

Turn the companion off in DroidDeck. That removes the mod and BepInEx. BepInEx may leave `BepInEx/config`, `BepInEx/cache` and `LogOutput.log`; they do nothing and can be deleted.

## Build

`bun run check` and `bun run pack` here build the page and the package. After changing C# code, run `game-src/build.sh`; it needs a .NET SDK, BepInEx and your own copy of the game's `Managed` folder. A test fails if the DLL does not match its source.

Licences: [NOTICES.md](NOTICES.md). Plan and reviews: [docs/plan.md](docs/plan.md).
