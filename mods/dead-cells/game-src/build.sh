#!/bin/sh
# Builds the game-side mod into ../game. See README.md for LOADER_DLLS.
set -eu
cd "$(dirname "$0")"
dotnet=${DOTNET:-dotnet}
dlls=${LOADER_DLLS:?set LOADER_DLLS to the folder with GameProxy.dll and ModCore.dll, see README.md}
out=../game/coremod/mods/DeadCellsCompanion
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
"$dotnet" build --no-incremental DeadCellsCompanion.csproj -c Release -o obj/out -p:LoaderDlls="$dlls" -v q
mkdir -p "$out"
cp obj/out/DeadCellsCompanion.dll modinfo.json "$out/"

# src/game-side.test.ts compares this list, so a mod that does not match its source cannot be merged.
(cd ../../.. && shasum -a 256 game-link/csharp/*.cs mods/dead-cells/game-src/src/*.cs mods/dead-cells/game-src/core/*.cs mods/dead-cells/game-src/DeadCellsCompanion.csproj mods/dead-cells/game-src/modinfo.json mods/dead-cells/game/coremod/mods/DeadCellsCompanion/*) >built.sha256
