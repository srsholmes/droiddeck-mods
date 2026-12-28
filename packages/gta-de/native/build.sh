#!/bin/sh
# build.sh <game table .c> <output .exe>: makes a game's helper, 64-bit as the games are. Needs mingw-w64 (brew install mingw-w64).
set -e
here=$(dirname "$0")
version=$(sed -n 's/^  "version": "\([0-9.]*\)".*/\1/p' "$(dirname "$1")/../companion.json")
[ -n "$version" ] || { echo "no version in $(dirname "$1")/../companion.json" >&2; exit 1; }
exec "$here/../../../game-link/native/build.sh" 64 "$2" "-I$here" "-DHELPER_VERSION=\"$version\"" "$1" "$here/reader.c" "$here/assets.c" "$here/find.c" "$here/unpack.c"
