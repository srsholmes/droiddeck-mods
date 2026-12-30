#!/bin/sh
# Builds the plugin against your own copy of the game's assemblies, then tests the parts that work without the game.
#   SILKSONG_MANAGED  the game's "Hollow Knight Silksong_Data/Managed" folder    BEPINEX  the BepInEx/core folder of the pinned release
#   DOTNET      the dotnet command
set -eu
cd "$(dirname "$0")"
M=${SILKSONG_MANAGED:?set SILKSONG_MANAGED to the game\'s Managed folder}
B=${BEPINEX:?set BEPINEX to the core folder of BepInEx}
. ../../../game-link/csharp-build/csc.sh
OUT=../game/BepInEx/plugins/DroidDeckSilksong/DroidDeckSilksong.dll

SHARED="$(echo ../../../game-link/csharp/*.cs ../../../packages/hollow/csharp/*.cs ../../../packages/hollow/csharp/core/*.cs)"

set --
for name in mscorlib netstandard System System.Core System.Net.Http System.IO.Compression Newtonsoft.Json Assembly-CSharp TeamCherry.Localization TeamCherry.SharedUtils PlayMaker TeamCherry.TK2D \
  UnityEngine UnityEngine.CoreModule UnityEngine.AnimationModule UnityEngine.AudioModule UnityEngine.UI UnityEngine.UIModule UnityEngine.Physics2DModule UnityEngine.PhysicsModule UnityEngine.ParticleSystemModule; do
  set -- "$@" "-r:$M/$name.dll"
done
csc -target:library -langversion:latest -nullable:enable -warnaserror -nowarn:CS8632 \
  "$@" "-r:$B/BepInEx.dll" "-out:$OUT" core/*.cs plugin/*.cs $SHARED

"$DOTNET" run -v q --project tests "-p:Managed=$(cd "$M" && pwd)" -- "$PWD/../fixtures/from-the-mod.jsonl"

# src/built.test.ts compares this list, so a DLL that does not match its source cannot be merged.
(cd ../../.. && shasum -a 256 game-link/csharp/*.cs packages/hollow/csharp/*.cs packages/hollow/csharp/core/*.cs mods/silksong/game-src/core/*.cs mods/silksong/game-src/plugin/*.cs \
  "mods/silksong/game-src/$OUT") >built.sha256
