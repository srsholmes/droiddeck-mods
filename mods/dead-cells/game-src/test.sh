#!/bin/sh
# Runs tests/ on this computer against your own copy of the game's res.pak, and fills ../game-files for the preview.
# usage: LOADER_DLLS=... ./test.sh <folder with res.pak>
set -eu
game=$(cd "${1:?folder with res.pak}" && pwd)
cd "$(dirname "$0")"
dotnet=${DOTNET:-$HOME/Work/personal/toolchains/dotnet11/dotnet}
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
"$dotnet" run --project tests/Tests.csproj -p:LoaderDlls="${LOADER_DLLS:?see README.md}" -- "$game" ../game-files/coremod/data/DeadCellsCompanion ../dist/link-test.jsonl
