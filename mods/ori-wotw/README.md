# Ori and the Will of the Wisps

**Status: built and checked on the Mac only. It has never run in the game or on the Thor.** Try [docs/device-test.md](docs/device-test.md) first.

## What it shows

- **Map.** The game's own painted map of the area Ori is in, always open: only the rooms your own map has uncovered, with Ori on it. Drag, pinch, and tap Ori's face to go back.
- **What is left here.** Life and energy fragments, shards, shard slots, Gorlek Ore, Spirit Light and more, as numbers. Tap one and its places on your map light up. Places your map does not have yet need a second tap that says so.
- **Ori.** What is on the three ability buttons, the shards you wear and what each does, Spirit Light, ore and keystones.
- **Quests.** The ones under way, in the game's own words, the followed one first.

Counts, places and quest words are read from the running game. What a shard does is written by us. It gives no other advice.

It only reads. It changes nothing in the game, your save or your achievements. If DroidDeck is not listening, the game goes on as always.

## Needs

- The Steam version of the game (app 1057090). Made for build 5845748; another version is said on the page.
- About 85 MB beside the game for its pictures: the companion copies the few it needs out of the game's own files, one map at a time as you reach new areas. None are in this package.

## Install

1. Import the `.ddcompanion` file in DroidDeck and turn it on for Ori and the Will of the Wisps.
2. Start the game as always. The first pictures should follow within a minute of loading a save; until then the rooms are drawn as plain shapes.

## Undo

Close the game and turn the companion off in DroidDeck. That removes what it added to the game's folder: `version.dll`, `ori-wotw-companion.log` and the folder `ori-wotw-companion`.

## Working on it

`bun run check` in this folder. `bun scripts/fixtures.ts` writes the made-up situations in `fixtures/`.

To see the page with the real art, run the picture copier on your own install. The result is git-ignored:

```sh
cc -std=gnu11 -o /tmp/ori-pictures game-src/test/pictures.c game-src/pictures.c -lm
mkdir -p game-files/ori-wotw-companion
/tmp/ori-pictures "<the game's folder>/oriwotw_Data" game-files/ori-wotw-companion 1 2 3 4 5 6 7 8 9 11 13 14
bun scripts/render.ts <folder for the pictures>
```

The game part is built by `game-src/build.sh` and needs llvm-mingw. `src/game-side.test.ts` runs its reading code against a made-up game and notices a forgotten build. How it works and why: [docs/plan.md](docs/plan.md).
