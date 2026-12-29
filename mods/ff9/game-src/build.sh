#!/bin/sh
# Builds both DLLs into ../game against your own copy of the game's libraries, then checks them.
#   FF9_MANAGED   the game's x64/FF9_Data/Managed folder (default: ../game-files/x64/FF9_Data/Managed)
#   DOTNET        the dotnet command, SDK 10 or newer
set -eu
cd "$(dirname "$0")"
M=${FF9_MANAGED:-../game-files/x64/FF9_Data/Managed}
DOTNET=${DOTNET:-dotnet}
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
CSC=$(ls "$(dirname "$("$DOTNET" --list-runtimes | sed -n 's/^Microsoft.NETCore.App .*\[\(.*\)\]/\1/p' | head -1)")"/../sdk/*/Roslyn/bincore/csc.dll | tail -1)
OUT=../game/DroidDeckCompanion
csc() { "$DOTNET" "$CSC" -nologo -noconfig -nostdlib -target:library -optimize -deterministic -debug- -langversion:5 -warnaserror "-pathmap:$PWD=/" "$@"; }

csc -r:"$M/mscorlib.dll" -out:$OUT/StreamingAssets/Scripts/Memoria.Scripts.DroidDeckCompanion.dll loader/Loader.cs
csc -r:"$M/mscorlib.dll" -r:"$M/System.dll" -r:"$M/UnityEngine.dll" -out:$OUT/companion/Companion.dll mod/*.cs ../../../game-link/csharp35/CompanionLink35.cs

"$DOTNET" run -v q --project check -- "$M" $OUT

# src/built.test.ts compares this list, so a DLL that does not match its source cannot be merged.
(cd ../../.. && shasum -a 256 game-link/csharp35/*.cs mods/ff9/game-src/loader/*.cs mods/ff9/game-src/mod/*.cs \
  mods/ff9/game/DroidDeckCompanion/companion/Companion.dll mods/ff9/game/DroidDeckCompanion/StreamingAssets/Scripts/*.dll) >built.sha256
