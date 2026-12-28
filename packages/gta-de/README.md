# @mods/gta-de

What the companions of the three GTA Definitive Edition games share. Each mod adds a table for its game, its names and its colours.

## The helper (`native/`)

A small Windows program. DroidDeck puts it in place of the program Steam starts; it starts that one, waits for the game behind the Rockstar launcher, and reads it from outside. It opens the game **for reading only** and never writes to it.

1. **Start.** Starts the original program with the same arguments and folder, and notes every program of the launch chain that comes and goes in `log.txt`, as numbered steps.
2. **Before the game runs.** Finds each address in the program file on disk by its code pattern (exactly one hit, or it is unknown). Makes `map.bin` and `art.bin` from the player's own pak, once per game version. Packed files go through the unpacker that came with the game.
3. **While it runs.** Leaves the first 15 seconds alone, checks that the running program is the file it looked through, then reads: player and status twice a second, blips every second, collectibles every 3 seconds.

It stops reading for good after three failed reads in a row, or when reading takes over a tenth of the time.

### A new game

1. Write `mods/<id>/game-src/game.c` with `const Game GAME`. `native/gta_de.h` explains each field, `native/test/table.c` is the shortest example, `mods/gta-sa/game-src/game.c` a full one.
2. Leave out what is not known (`NO` for a layout member). The helper then does not send it, and the page leaves it out.
3. Build it with `native/build.sh game.c GTAxxDS.exe` (needs mingw-w64).
4. Ship **empty** `log.txt`, `map.bin` and `art.bin` next to the helper. DroidDeck then deletes them when the companion is turned off. The helper only fills files that are there.
5. Test it: `readTable`, `World` and `startGame` from `@mods/gta-de/testing` run your table against made-up memory. See `src/helper.test.ts` here.

## The page (`src/`)

| File          | Holds                                                                                                                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `protocol.ts` | the messages, the same for all three games. A mod's `src/protocol.ts` is `export { gtaProtocol as protocol } from "@mods/gta-de"`                                                            |
| `files.ts`    | readers for `map.bin` and `art.bin`, and picture formats                                                                                                                                     |
| `logic/`      | distances and the glide between messages, the one target, what is left nearby, the road into the game (which stage, what to do), what works, the last place outside, words. Tested, no React |
| `react/`      | `AssetsProvider`, `Picture`, `MapView`, `useLastOutside`, `useSwitch` (a remembered switch, off at the start), and `Stars`, `Bar`, `Toggle`, `RoadLine`                                      |

What a mod gives: its icon and weapon tables, a `MapStyle` (colour per material of its map, which are streets, which are houses), labels, and a rough `Sketch` for when the map can't be read. See `mods/gta-sa/src/data/`.

`MapView` paints the game's map into tiles once and keeps 60; moving only shifts them, at about 30 pictures a second, and nothing is drawn while nothing moves.

The parts take the mod's look from its `main.css`: the colours of `@mods/ui`, a `font-number` family and an `.outlined` class. Chromium 109 can't put a text stroke behind HTML letters, so `.outlined` is made of shadows.
