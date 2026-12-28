#!/bin/sh
# Builds the starter against your own copy of Celeste.exe, then tests what works without the game.
#   CELESTE    the game's folder (only Celeste.exe is needed)
#   WINE_MONO  an unpacked wine-mono-*-x86.tar.xz: .NET Framework to compile against, and the public half of XNA's key
#   MONO       a mono command, the runtime Proton gives the game, for the tests
#   DOTNET     the dotnet command
set -eu
cd "$(dirname "$0")"
G=${CELESTE:?set CELESTE to the folder with Celeste.exe}
MONO=${MONO:-mono}
. ../../../game-link/csharp-build/net472.sh
T=$(mktemp -d)
trap 'rm -r "$T"' EXIT
OUT=../game/DroidDeckCeleste.exe
LINK=../../../game-link/csharp/*.cs


# Wine Mono forwards XNA to its own library. Our program must name the real XNA, so it is compiled against an outline of it.
real_xna tools/xna "$T"
net472 -target:winexe -platform:x86 -nullable:enable -warnaserror -nowarn:CS8632,CS1701,CS1702 "-r:$G/Celeste.exe" $XNA "-out:$OUT" core/*.cs launcher/*.cs $LINK

# The small parts, on the same kind of runtime the game gets under Proton.
net472 -target:exe -nowarn:CS8632 "-out:$T/tests.exe" tests/Program.cs core/*.cs $LINK
"$MONO" "$T/tests.exe"

# The starter itself, with a stand-in for the game. Exit code 7 shows that the game's own code comes back.
mkdir -p "$T/stand-in/DroidDeckCeleste"
cp "$OUT" "$T"/Microsoft.Xna.Framework*.dll "$T/stand-in/"
net472 -target:exe -platform:x86 $XNA "-out:$T/stand-in/Celeste.exe" stand-in/Celeste.cs
code=0
(cd "$T/stand-in" && DROIDDECK_COMPANION_TOKEN=test-token "$MONO" DroidDeckCeleste.exe "$OLDPWD/../fixtures/map-menu-to-paused.jsonl" "two words") || code=$?
cat "$T/stand-in/DroidDeckCeleste/companion.log"
[ $code = 7 ] || { echo "the stand-in game ended with $code, not 7"; exit 1; }

# src/game-side.test.ts compares this list, so a starter that does not match its source cannot be merged.
(cd ../../.. && shasum -a 256 game-link/csharp/*.cs mods/celeste/game-src/core/*.cs mods/celeste/game-src/launcher/*.cs mods/celeste/game/DroidDeckCeleste.exe) >built.sha256
