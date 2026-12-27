#!/bin/sh
# Builds HadesDS.exe with llvm-mingw. Usage: build.sh [folder of the toolchain] [output]
set -eu
here=$(cd "$(dirname "$0")" && pwd)
bin=${1:+$1/bin/}
out=${2:-$here/../game/bin/HadesDS.exe}
mkdir -p "$(dirname "$out")"
"${bin}x86_64-w64-mingw32-clang" -std=c11 -O2 -Wall -Wextra -Werror -municode -mwindows -static -s \
  -Wl,--no-insert-timestamp -o "$out" "$here/launcher.c" "$here/relay.c" -lws2_32
echo "$out"
