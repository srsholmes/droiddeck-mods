#!/bin/sh
# Builds HadesDS.exe with llvm-mingw from the PATH, or from the folder in LLVM_MINGW. Usage: build.sh [output]
# Without an output it writes game/bin/HadesDS.exe, and the list of what that was built from.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
bin=${LLVM_MINGW:+$LLVM_MINGW/bin/}
out=${1:-$here/../game/bin/HadesDS.exe}
mkdir -p "$(dirname "$out")"
"${bin}x86_64-w64-mingw32-clang" -std=c11 -O2 -Wall -Wextra -Werror -municode -mwindows -static -s \
  -Wl,--no-insert-timestamp -o "$out" "$here/launcher.c" "$here/relay.c" -lws2_32
if [ $# = 0 ]; then
  cd "$here/../../.."
  shasum -a 256 mods/hades/game-src/*.[ch] mods/hades/game/bin/HadesDS.exe > "$here/built.sha256"
fi
echo "$out"
