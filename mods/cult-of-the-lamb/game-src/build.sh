#!/bin/sh
# Builds the plugin against your own copy of the game's assemblies, then tests the parts that work without the game.
#   COTL_MANAGED  the game's "Cult Of The Lamb_Data/Managed" folder    BEPINEX  the BepInEx/core folder of the pinned release
#   DOTNET        the dotnet command
set -eu
cd "$(dirname "$0")"
M=${COTL_MANAGED:?set COTL_MANAGED to the game\'s Managed folder}
B=${BEPINEX:?set BEPINEX to the core folder of BepInEx}
. ../../../game-link/csharp-build/csc.sh
OUT=../game/BepInEx/plugins/DroidDeckCultOfTheLamb/DroidDeckCultOfTheLamb.dll

set --
for name in mscorlib netstandard System System.Core Newtonsoft.Json Assembly-CSharp spine-unity \
  UnityEngine UnityEngine.CoreModule UnityEngine.UI UnityEngine.UIModule Unity.TextMeshPro; do
  [ -f "$M/$name.dll" ] && set -- "$@" "-r:$M/$name.dll" || echo "not there: $name"
done
# It holds a namespace called Socket, which would hide the Socket of our link: known here under another name.
set -- "$@" "-r:firstpass=$M/Assembly-CSharp-firstpass.dll"
csc -target:library -langversion:latest -nullable:enable -warnaserror -nowarn:CS8632 \
  "$@" "-r:$B/BepInEx.dll" "-out:$OUT" core/*.cs plugin/*.cs ../../../game-link/csharp/*.cs

"$DOTNET" run -v q --project tests "-p:Managed=$(cd "$M" && pwd)" -- "$PWD/../fixtures/from-the-mod.jsonl"

# src/built.test.ts compares this list, so a DLL that does not match its source cannot be merged.
(cd ../../.. && shasum -a 256 game-link/csharp/*.cs mods/cult-of-the-lamb/game-src/core/*.cs mods/cult-of-the-lamb/game-src/plugin/*.cs \
  "mods/cult-of-the-lamb/game-src/$OUT") >built.sha256
