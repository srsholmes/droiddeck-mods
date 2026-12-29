#!/bin/sh
# Builds the launcher against your own copy of Terraria.exe, then tests what works without the game.
#   TERRARIA   the game's folder (only Terraria.exe is needed)
#   WINE_MONO  an unpacked wine-mono-*-x86.tar.xz: .NET Framework to compile against, and the public half of XNA's key
#   MONO       a mono command, the runtime Proton gives the game, for the tests
#   DOTNET     the dotnet command
set -eu
cd "$(dirname "$0")"
G=${TERRARIA:?set TERRARIA to the folder with Terraria.exe}
MONO=${MONO:-mono}
. ../../../game-link/csharp-build/net472.sh
T=$(mktemp -d)
trap 'rm -r "$T"' EXIT
OUT=../game/DroidDeckTerraria.exe

"$DOTNET" run tools/unpack.cs "$G/Terraria.exe" "$T" ReLogic Newtonsoft.Json

# Wine Mono forwards XNA to its own library. Our program must name the real XNA, so it is compiled against an outline of it.
real_xna tools/xna "$T"
SOURCES="core/*.cs launcher/*.cs ../../../game-link/csharp/*.cs"
net472 -target:winexe -platform:x86 -nullable:enable -warnaserror -nowarn:CS8632,CS1701,CS1702 "-r:$G/Terraria.exe" "-r:$T/ReLogic.dll" "-r:$T/Newtonsoft.Json.dll" \
  $XNA "-out:$OUT" $SOURCES
"$DOTNET" run tools/large-address.cs "$OUT"

# Tests, on the same kind of runtime the game gets under Proton.
mkdir -p "$T/stand-in/DroidDeckTerraria/map"
cp "$OUT" "$T/Newtonsoft.Json.dll" "$T/stand-in/"
net472 -target:exe -nowarn:CS8632 "-r:$T/Newtonsoft.Json.dll" "-out:$T/stand-in/tests.exe" tests/Program.cs core/*.cs ../../../game-link/csharp/*.cs
"$MONO" "$T/stand-in/tests.exe" "$PWD/../fixtures/map-at-home.jsonl"

# Life and mana with the game's own classes: hidden, saved meanwhile, and back.
net472 -target:exe -platform:x86 -nullable:enable "-r:$G/Terraria.exe" "-r:$T/ReLogic.dll" "-out:$T/bars.exe" tests/bars/Program.cs core/Usings.cs core/Cover.cs launcher/Bars.cs ../../../game-link/csharp/*.cs "-r:$T/Newtonsoft.Json.dll"
cp "$G/Terraria.exe" "$T/"
"$MONO" "$T/bars.exe" "$T/settings.json"

# The launcher itself, with a stand-in for the game.
net472 -target:library "-out:$T/stand-in/ReLogic.dll" stand-in/ReLogic.cs
net472 -target:exe -platform:x86 "-out:$T/stand-in/Terraria.exe" stand-in/Terraria.cs
(cd "$T/stand-in" && "$MONO" DroidDeckTerraria.exe one two)
cat "$T/stand-in/DroidDeckTerraria/companion.log"

# src/game-side.test.ts compares this list, so a launcher that does not match its source cannot be merged.
(cd ../../.. && shasum -a 256 game-link/csharp/*.cs mods/terraria/game-src/core/*.cs mods/terraria/game-src/launcher/*.cs mods/terraria/game/DroidDeckTerraria.exe) >built.sha256
