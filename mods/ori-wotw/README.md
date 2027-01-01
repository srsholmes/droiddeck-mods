# Ori and the Will of the Wisps

[← All companions](../../README.md#the-companions)

Bottom-screen companion for the Steam version of the game (1057090).

**Status: 0.1.2. It ran on the Thor on 29 December 2026** in a new game: the painted map follows Ori, the Hints switch works both ways, Ori's page and the quests are right, and quitting to the title clears the page, at 59 frames a second. On 1 January 2027 it ran on a SteamOS handheld with edited copies of a save: the map, Ori's page and the shards worn matched the game in Wellspring Glades, Kwolok's Hollow, the Wellspring, Silent Woods, Baur's Reach, Luma Pools, Mouldwood Depths, Windswept Wastes, Windtorn Ruins, Willow's End and Midnight Burrows, and going back to a save loaded earlier left nothing of the other one on the page. A session of 27 minutes with 17 changes of save stayed right, without errors. Not tried in the game: playing those areas through. On 1 January 2027 the fixed build ran on the Thor at 59 frames a second on average, with about five slower frames a second (not compared with the companion off): the map, Ori's place, the Spirit Light and the empty shard slots matched the game, and the helper copied all 73 pictures. Three shards showed their own pictures on the page from made-up data; shards worn in the game were not seen.

## Screenshots

Taken with Hints on: by default the numbers are only of what your own map shows.

<img src="docs/screenshots/both-screens.jpg" alt="Ori and the Will of the Wisps on both screens: Inkwater Marsh above, the painted map below, with Hints on" width="480">

<img src="docs/screenshots/left.jpg" alt="Life cells still to find in Inkwater Marsh, with Hints on" width="400">
<img src="docs/screenshots/ori.jpg" alt="Abilities on the buttons, and shards worn" width="400">

## What it shows

- **Map.** The game's own painted map of the area Ori is in, always open: only the rooms your own map has uncovered, with Ori on it. Drag, pinch, and tap Ori's face to go back.
- **On your map.** Life and energy fragments, shards, shard slots, Gorlek Ore, Spirit Light and more that your own map shows and you have not taken yet, as numbers. Tap one and its places light up.
- **Ori.** What is on the three ability buttons, the shards you wear and what each does, Spirit Light, ore and keystones.
- **Quests.** The ones under way, in the game's own words, the followed one first.

**Hints** are off until you turn them on in **Ori > Setup** (the gear), and the choice is kept. They add what you have not found:

- the numbers count everything left in the area, also what your map does not show yet
- after tapping a kind, **Show the rest** shows those places too
- it says when nothing is left in the area

Counts, places and quest words are read from the running game. What a shard does is written by us. It gives no other advice.

It only reads. It changes nothing in the game, your save or your achievements. If DroidDeck is not listening, the game goes on as always.

## A cleaner game screen

The game can hide its own health, energy and buttons until they matter: look for **HUD** in its settings and choose the dynamic one. Turning it off altogether also hides health and energy, which this page does not show.

## Needs

- DroidDeck on a handheld with two screens, such as the AYN Thor.
- The Steam version of the game (app 1057090). Made for build 5845748; another version is said on the page.
- No mod loader. Another mod that also needs `version.dll` cannot be used together with this one.
- About 85 MB beside the game for its pictures: the companion copies the few it needs out of the game's own files, one map at a time as you reach new areas. None are in this package.

## Install

1. Back up your save: copy `steamapps/compatdata/1057090/pfx/drive_c/users/steamuser/AppData/Local/Ori and the Will of The Wisps` somewhere safe. This path has not been checked on the Thor; if it is not there, search for `*.uberstate`.
2. Run this in a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

   ```sh
   curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- ori-wotw
   ```

   No terminal? Download [ori-wotw.ddcompanion](https://github.com/srsholmes/droiddeck-mods/releases/latest/download/ori-wotw.ddcompanion) on the handheld.

3. In DroidDeck, open **More > Companions**, scroll to the end and tap **Import** next to the file, or **Browse** to pick your download. Turn it on for Ori and the Will of the Wisps.
4. Start the game and load a save. The first pictures follow within a minute; until then the rooms are drawn as plain shapes.

To update, do steps 2 and 3 again.

## If something fails

Open an issue with `ori-wotw-companion.log` from the game's folder. Copy it before the next start, which empties it. If the game does not start at all, delete `version.dll` from its folder by hand.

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

The game part is built by `game-src/build.sh` and needs llvm-mingw. `src/game-side.test.ts` runs its reading code against a made-up game, its `main.c` against made-up failures, and notices a forgotten build.
