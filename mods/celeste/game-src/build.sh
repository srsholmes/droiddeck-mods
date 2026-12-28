#!/bin/sh
# Builds the starter against your own copy of Celeste.exe, then tests what works without the game.
#   CELESTE    the game's folder (only Celeste.exe is needed)
#   WINE_MONO  an unpacked wine-mono-*-x86.tar.xz: .NET Framework to compile against, and the public half of XNA's key
#   MONO       a mono command, the runtime Proton gives the game, for the tests
#   DOTNET     the dotnet command
set -eu
cd "$(dirname "$0")"
G=${CELESTE:?set CELESTE to the folder with Celeste.exe}
W=${WINE_MONO:?set WINE_MONO to an unpacked wine-mono}
DOTNET=${DOTNET:-dotnet}
MONO=${MONO:-mono}
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
CSC=$(ls "$(dirname "$("$DOTNET" --list-runtimes | sed -n 's/^Microsoft.NETCore.App .*\[\(.*\)\]/\1/p' | head -1)")"/../sdk/*/Roslyn/bincore/csc.dll | tail -1)
T=$(mktemp -d)
trap 'rm -r "$T"' EXIT
OUT=../game/DroidDeckCeleste.exe
API="$W/lib/mono/4.7.2-api"
LINK=../../../game-link/csharp/CompanionLink.cs

compile() { "$DOTNET" "$CSC" -nologo -noconfig -nostdlib -optimize -deterministic -debug- -langversion:latest "-pathmap:$PWD=/" \
  "-r:$API/mscorlib.dll" "-r:$API/System.dll" "-r:$API/System.Core.dll" "$@"; }

# Wine Mono forwards XNA to its own library. Our program must name the real XNA, so it is compiled against an outline of it.
"$DOTNET" run tools/public-key.cs "$(ls "$W"/lib/mono/gac/Microsoft.Xna.Framework/*/*.dll)" "$T/xna.key"
compile -target:library -publicsign "-keyfile:$T/xna.key" "-out:$T/Microsoft.Xna.Framework.dll" tools/xna/Framework.cs
compile -target:library -publicsign "-keyfile:$T/xna.key" "-r:$T/Microsoft.Xna.Framework.dll" "-out:$T/Microsoft.Xna.Framework.Game.dll" tools/xna/Game.cs
XNA="-r:$T/Microsoft.Xna.Framework.dll -r:$T/Microsoft.Xna.Framework.Game.dll"
compile -target:winexe -platform:x86 -nullable:enable -warnaserror -nowarn:CS8632,CS1701,CS1702 "-r:$G/Celeste.exe" $XNA "-out:$OUT" core/*.cs launcher/*.cs $LINK

# The small parts, on the same kind of runtime the game gets under Proton.
compile -target:exe -nowarn:CS8632 "-out:$T/tests.exe" tests/Program.cs core/*.cs $LINK
"$MONO" "$T/tests.exe"

# The starter itself, with a stand-in for the game. Exit code 7 shows that the game's own code comes back.
mkdir -p "$T/stand-in/DroidDeckCeleste" "$T/stand-in/Content/Maps"
cp "$OUT" "$T"/Microsoft.Xna.Framework*.dll "$T/stand-in/"
compile -target:exe -platform:x86 $XNA "-out:$T/stand-in/Celeste.exe" stand-in/Celeste.cs
code=0
(cd "$T/stand-in" && DROIDDECK_COMPANION_TOKEN=test-token "$MONO" DroidDeckCeleste.exe "$OLDPWD/../fixtures/from-the-mod.jsonl" "two words") || code=$?
cat "$T/stand-in/DroidDeckCeleste/companion.log"
[ $code = 7 ] || { echo "the stand-in game ended with $code, not 7"; exit 1; }

# src/built.test.ts compares this list, so a starter that does not match its source cannot be merged.
(cd ../../.. && shasum -a 256 game-link/csharp/CompanionLink.cs mods/celeste/game-src/core/*.cs mods/celeste/game-src/launcher/*.cs mods/celeste/game/DroidDeckCeleste.exe) >built.sha256
