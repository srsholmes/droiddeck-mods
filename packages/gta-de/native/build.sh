#!/bin/sh
# build.sh <game table .c> <output .exe>: makes a game's helper, 64-bit as the games are. Needs mingw-w64 (brew install mingw-w64).
set -e
here=$(dirname "$0")
exec "$here/../../../game-link/native/build.sh" 64 "$2" "-I$here" "$1" "$here/reader.c" "$here/assets.c" "$here/find.c" "$here/unpack.c"
