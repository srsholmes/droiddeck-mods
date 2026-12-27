# Hades

Which door, which boon, what you are building towards, and what the next boss does. Read only. The page, the advice and the messages are shared with Hades II: [`packages/hades`](../../packages/hades).

## How it works

1. DroidDeck copies the game's `Content/Scripts/RoomManager.lua` aside and puts a two-line stub in its place, which loads that copy and then `Exporter.lua`. Turning the companion off puts the original back.
2. `Exporter.lua` looks at the game ten times a second and prints one line of JSON per topic. It replaces no game function, uses only locals (the game saves stray globals), and stops for good after three errors in a row.
3. `HadesDS.exe` starts the untouched `Hades.exe` beside it, reads what it prints and passes our lines to DroidDeck. One thread only empties the pipe, so the game never waits for the network. It writes `HadesDS.log` in the game's folder.

**After a game update, or before Steam verifies files: turn the companion off first**, then on again. Turned off after an update, it would put the old `RoomManager.lua` back; if that happened, verify the files in Steam with the companion off.

## Build and test

```sh
mods/hades/game-src/build.sh <llvm-mingw folder>              # game/bin/HadesDS.exe
uv run --with lupa python mods/hades/tests/run.py             # launcher, exporter on Lua 5.1 to 5.3, install and undo
uv run --with lupa python mods/hades/tests/run.py --scripts <game>/Content/Scripts    # also your own copy of the scripts
```

First test on the device: [docs/device-test.md](docs/device-test.md). Credits: [NOTICES.md](NOTICES.md).
