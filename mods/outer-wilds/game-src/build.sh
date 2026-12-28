#!/bin/sh
# Builds the plugin against your own copy of the game's assemblies, then tests the parts that work without the game.
#   OW_MANAGED  the game's OuterWilds_Data/Managed folder    BEPINEX  the BepInEx/core folder of the pinned release
#   DOTNET      the dotnet command
set -eu
cd "$(dirname "$0")"
M=${OW_MANAGED:?set OW_MANAGED to the game\'s Managed folder}
B=${BEPINEX:?set BEPINEX to the core folder of BepInEx}
DOTNET=${DOTNET:-dotnet}
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
CSC=$(ls "$(dirname "$("$DOTNET" --list-runtimes | sed -n 's/^Microsoft.NETCore.App .*\[\(.*\)\]/\1/p' | head -1)")"/../sdk/*/Roslyn/bincore/csc.dll | tail -1)
OUT=../game/BepInEx/plugins/DroidDeckOuterWilds/DroidDeckOuterWilds.dll

set --
for name in mscorlib netstandard System System.Core System.Net.Http Newtonsoft.Json Assembly-CSharp \
  UnityEngine UnityEngine.CoreModule UnityEngine.AudioModule UnityEngine.AnimationModule UnityEngine.ImageConversionModule UnityEngine.PhysicsModule UnityEngine.UI UnityEngine.UIModule UnityEngine.TextRenderingModule; do
  [ -f "$M/$name.dll" ] && set -- "$@" "-r:$M/$name.dll" || echo "not there: $name"
done
"$DOTNET" "$CSC" -nologo -noconfig -nostdlib -target:library -optimize -deterministic -debug- -langversion:latest -nullable:enable -warnaserror -nowarn:CS8632 "-pathmap:$PWD=/" \
  "$@" "-r:$B/BepInEx.dll" "-out:$OUT" core/*.cs plugin/*.cs ../../../game-link/csharp/CompanionLink.cs

"$DOTNET" run -v q --project tests "-p:Managed=$(cd "$M" && pwd)" -- "$PWD/../fixtures/from-the-mod.jsonl"

# src/built.test.ts compares this list, so a DLL that does not match its source cannot be merged.
(cd ../../.. && shasum -a 256 game-link/csharp/CompanionLink.cs mods/outer-wilds/game-src/core/*.cs mods/outer-wilds/game-src/plugin/*.cs \
  "mods/outer-wilds/game-src/$OUT") >built.sha256
