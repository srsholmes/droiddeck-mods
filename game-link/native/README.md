# Helpers in C

For games that can't be modded from inside: a program of ours starts the game the way Steam would, finds it by name and reads
it from outside; read only, unless it is built to write (below). This folder has everything but the game itself.

| File               | What                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------- |
| `link.c`, `link.h` | the connection to DroidDeck: token, trying again, noticing a closed link. Usable alone |
| `topics.c`         | building JSON, sending what changed, everything again on a new connection, the beat    |
| `reads.c`          | reads within a budget, stopping when they are too slow, the program's build stamp      |
| `steps.c`          | the steps on the Setup screen                                                          |
| `stay.c`           | how long the starter stays, because Steam takes the game for closed when it ends       |
| `plat_win.c`       | Windows: start, log, find, read, files                                                 |
| `test/plat_fake.c` | the same for tests: the game's memory is a file                                        |

A game's own part, in `mods/<id>/game-src/`:

1. `const Helper *helper(void)`: its table. `helper.h` explains each field, `test/toy.c` is the shortest example.
2. `void helper_read(game_dir, own_dir, again)`: the loop. It must call `link_poll()` and `flush()` at least twice a second, `slow_from_now()` when a link comes back, `too_slow_look()` after reads, and `session_new()` when the game ends.
3. `build.sh`: `../../../game-link/native/build.sh 32|64 ../game/<X>/<X>.exe game.c ...`
4. Tests: `buildNative`, `memoryFile` and `startHelper` from `@mods/cli/testing`.

A helper that changes something in the game when the player taps a button is built with `-DHELPER_WRITES`: it may use
`plat_write`, and takes the page's lines with `link_heard()`. Without it the program is the same as before, byte for byte.
With `-DHELPER_STARTER` the mod chooses at each start what is started (`helper_starter()`), as FFX does to skip its launcher.

The package must bring the log file, empty; the helper never creates files. A mod that uses this names
[BaileyPillon/spira-companion-releases](https://github.com/BaileyPillon/spira-companion-releases) (MIT; how to find and open the game)
in its `NOTICES.md`, for `game-link/native/plat_win.c`.

A change here changes every helper: rebuild those of ffx, fft, chrono-trigger, gta-3, gta-vc and gta-sa, and try them on the Thor.
