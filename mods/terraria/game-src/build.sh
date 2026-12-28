#!/bin/sh
# Builds the launcher against your own copy of Terraria.exe, then tests what works without the game.
#   TERRARIA   the game's folder (only Terraria.exe is needed)
#   WINE_MONO  an unpacked wine-mono-*-x86.tar.xz: .NET Framework to compile against, and the public half of XNA's key
#   MONO       a mono command, the runtime Proton gives the game, for the tests
#   DOTNET     the dotnet command
set -eu
cd "$(dirname "$0")"
G=${TERRARIA:?set TERRARIA to the folder with Terraria.exe}
W=${WINE_MONO:?set WINE_MONO to an unpacked wine-mono}
DOTNET=${DOTNET:-dotnet}
MONO=${MONO:-mono}
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
CSC=$(ls "$(dirname "$("$DOTNET" --list-runtimes | sed -n 's/^Microsoft.NETCore.App .*\[\(.*\)\]/\1/p' | head -1)")"/../sdk/*/Roslyn/bincore/csc.dll | tail -1)
T=$(mktemp -d)
trap 'rm -r "$T"' EXIT
OUT=../game/DroidDeckTerraria.exe
API="$W/lib/mono/4.7.2-api"

"$DOTNET" run tools/unpack.cs "$G/Terraria.exe" "$T" ReLogic Newtonsoft.Json
compile() { "$DOTNET" "$CSC" -nologo -noconfig -nostdlib -optimize -deterministic -debug- -langversion:latest "-pathmap:$PWD=/" \
  "-r:$API/mscorlib.dll" "-r:$API/System.dll" "-r:$API/System.Core.dll" "$@"; }

# Wine Mono forwards XNA to its own library. Our program must name the real XNA, so it is compiled against an outline of it.
"$DOTNET" run tools/public-key.cs "$(ls "$W"/lib/mono/gac/Microsoft.Xna.Framework/*/*.dll)" "$T/xna.key"
compile -target:library -publicsign "-keyfile:$T/xna.key" "-out:$T/Microsoft.Xna.Framework.dll" tools/xna/Framework.cs
compile -target:library -publicsign "-keyfile:$T/xna.key" "-r:$T/Microsoft.Xna.Framework.dll" "-out:$T/Microsoft.Xna.Framework.Game.dll" tools/xna/Game.cs
SOURCES="core/*.cs launcher/*.cs ../../../game-link/csharp/CompanionLink.cs"
compile -target:winexe -platform:x86 -nullable:enable -warnaserror -nowarn:CS8632,CS1701,CS1702 "-r:$G/Terraria.exe" "-r:$T/ReLogic.dll" "-r:$T/Newtonsoft.Json.dll" \
  "-r:$T/Microsoft.Xna.Framework.dll" "-r:$T/Microsoft.Xna.Framework.Game.dll" "-out:$OUT" $SOURCES
"$DOTNET" run tools/large-address.cs "$OUT"

# Tests, on the same kind of runtime the game gets under Proton.
mkdir -p "$T/stand-in/DroidDeckTerraria/map"
cp "$OUT" "$T/Newtonsoft.Json.dll" "$T/stand-in/"
compile -target:exe -nowarn:CS8632 "-r:$T/Newtonsoft.Json.dll" "-out:$T/stand-in/tests.exe" tests/Program.cs core/*.cs ../../../game-link/csharp/CompanionLink.cs
"$MONO" "$T/stand-in/tests.exe" "$PWD/../fixtures/from-the-mod.jsonl"

# The launcher itself, with a stand-in for the game.
compile -target:library "-out:$T/stand-in/ReLogic.dll" stand-in/ReLogic.cs
compile -target:exe -platform:x86 "-out:$T/stand-in/Terraria.exe" stand-in/Terraria.cs
(cd "$T/stand-in" && "$MONO" DroidDeckTerraria.exe one two)
cat "$T/stand-in/DroidDeckTerraria/companion.log"

# src/built.test.ts compares this list, so a launcher that does not match its source cannot be merged.
(cd ../../.. && shasum -a 256 game-link/csharp/CompanionLink.cs mods/terraria/game-src/core/*.cs mods/terraria/game-src/launcher/*.cs mods/terraria/game/DroidDeckTerraria.exe) >built.sha256
