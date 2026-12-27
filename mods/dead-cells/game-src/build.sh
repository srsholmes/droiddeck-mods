#!/bin/sh
# Builds the game-side mod into ../game. See README.md for LOADER_DLLS.
set -eu
cd "$(dirname "$0")"
dotnet=${DOTNET:-$HOME/Work/personal/toolchains/dotnet11/dotnet}
dlls=${LOADER_DLLS:?set LOADER_DLLS to the folder with GameProxy.dll and ModCore.dll, see README.md}
out=../game/coremod/mods/DeadCellsCompanion
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
"$dotnet" build DeadCellsCompanion.csproj -c Release -o obj/out -p:LoaderDlls="$dlls" -v q
mkdir -p "$out"
cp obj/out/DeadCellsCompanion.dll modinfo.json "$out/"
