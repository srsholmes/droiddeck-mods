# Final Fantasy IX companion

A DroidDeck bottom-screen companion for the Steam version (app 377840) with [Memoria](https://github.com/Albeoris/Memoria).

**Status: not yet run on the Thor.** Tested on a Mac only: the page with recorded messages, the game part in a small fake game.

## What it shows

- **In a fight:** the enemy, its weaknesses, which ailments work, the best thing left to steal with its odds for one try, your best attack, the Trance gauges.
- **Outside a fight:** the ability each person is closest to learning. **Party** shows AP per item and what is safe to swap.
- **More:** tips and spoilers on or off, and how the connection is doing.

It only reads the game. Saves and the game's own files are never changed.

## Needs

- Memoria installed in the game. It handles both ways Memoria stores elements (up to 2026-10-31, and since v2026.11.09), but only the 2026-10-31 build was checked against its real files.
- Moguri is optional.

## Install

1. Back up your save and `Memoria.ini`: [docs/device-test.md](docs/device-test.md), step 1.
2. Import `ff9-<version>.ddcompanion` in DroidDeck and turn it on for Final Fantasy IX.
3. Open the FF9 launcher, then **Mod Manager**, and tick **DroidDeck Companion**. This is needed once.
4. Press Play. On the first start the pictures are copied from your own game; that takes about 20 seconds.

## Undo

1. Untick **DroidDeck Companion** in Mod Manager.
2. Turn the companion off in DroidDeck. This removes its folder from the game.

Its name may stay in `Memoria.ini`, where it does nothing.

## Build

`bun run check` and `bun run pack` here build the page and the package. After changing C# code, run `game-src/build.sh`; it needs a .NET SDK and your own copy of the game's `Managed` folder. A test fails if the DLLs do not match their source.

GPL-3.0, see [LICENSE](LICENSE) and [NOTICES.md](NOTICES.md). Plans: [docs/plan.md](docs/plan.md).
