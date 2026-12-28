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

| File          | Holds                                                    |
| ------------- | -------------------------------------------------------- |
| `protocol.ts` | the messages, the same for all three games               |
| `files.ts`    | readers for `map.bin` and `art.bin`, and picture formats |
