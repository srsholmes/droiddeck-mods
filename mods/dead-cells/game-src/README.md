# The game-side mod

A small plugin for [DCCM](https://github.com/dead-cells-core-modding/core) 35.17.4. It reads and never writes game values.

- `src/`: the only code that touches the game. `GameReader` copies plain values on the game thread, `CompanionMod` paces it and stops after three failures in a row.
- `core/`: no game or loader types, so it runs and is tested on any computer. Reads `res.pak` (item and level database, English names, door times, art) and builds the messages.
- `tests/`: runs `core/` against your own `res.pak`, then sends messages over a real local socket.
- Messages: `../src/protocol.ts`. Log: `<game>/coremod/dead-cells-companion.log`, new on each start.

## Build

Needs the .NET 11 SDK (set `DOTNET` if it is not on the PATH) and `LOADER_DLLS`: one folder with, copied from a game that was started once with DCCM,

- `GameProxy.dll`, which the loader makes from the game itself on its first start (it is in `coremod/cache`). It is made from the game, so never commit it.
- `ModCore.dll`, `ModCore.Common.dll`, `HaxeProxy.dll`, `HashlinkSharp.dll`, `Newtonsoft.Json.dll` and `Serilog.dll` from `coremod/core/host`.

```sh
LOADER_DLLS=/path/to/dlls ./build.sh                         # writes ../game/coremod/mods/DeadCellsCompanion
LOADER_DLLS=/path/to/dlls ./test.sh /folder/with/res.pak     # also fills the git-ignored ../game-files for the preview
```

## When the game updates

`TestedGame` in `src/CompanionMod.cs` is the game version this was made for (35). Another version still runs, the page says "not tested", and a missing value stops the companion, not the game.
