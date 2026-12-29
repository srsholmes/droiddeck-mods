#!/bin/sh
# Builds the plugin against your own copy of the game's assemblies, then tests the parts that work without the game.
#   ORI_DATA  the game's oriDE_Data folder    BEPINEX  the BepInEx/core folder of the pinned release (win_x86)
#   DOTNET    the dotnet command, SDK 10 or newer
set -eu
cd "$(dirname "$0")"
M=${ORI_DATA:?set ORI_DATA to the game\'s oriDE_Data folder}/Managed
B=${BEPINEX:?set BEPINEX to the core folder of BepInEx}
. ../../../game-link/csharp-build/csc.sh
OUT=../game/BepInEx/plugins/DroidDeckOri/DroidDeckOri.dll
SHARED="../../../game-link/csharp35/CompanionLink35.cs ../../../game-link/csharp/ModLog.cs ../../../game-link/csharp/Part.cs"
mkdir -p "$(dirname "$OUT")"

# Unity 5.3 runs .NET 2.0/3.5: the game's own mscorlib is what this is compiled against.
csc -target:library -langversion:latest -warnaserror \
  "-r:$M/mscorlib.dll" "-r:$M/System.dll" "-r:$M/System.Core.dll" "-r:$M/UnityEngine.dll" "-r:$M/Assembly-CSharp.dll" "-r:$B/BepInEx.dll" \
  "-out:$OUT" core/*.cs plugin/*.cs $SHARED

"$DOTNET" run -v q --project tests -- "$ORI_DATA"

# src/game-side.test.ts compares this list, so a DLL that does not match its source cannot be merged.
(cd ../../.. && shasum -a 256 game-link/csharp35/CompanionLink35.cs game-link/csharp/ModLog.cs game-link/csharp/Part.cs \
  mods/ori-bf/game-src/core/*.cs mods/ori-bf/game-src/plugin/*.cs "mods/ori-bf/game-src/$OUT") >built.sha256
