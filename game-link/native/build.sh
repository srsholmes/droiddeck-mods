#!/bin/sh
# build.sh 32|64 <output .exe> <the game's .c files and further options>: makes a helper, as wide as its game is.
# Needs mingw-w64 (brew install mingw-w64). The output is the same for the same sources and compiler.
set -e
here=$(cd "$(dirname "$0")" && pwd)
bits=$1 out=$2
shift 2
case $bits in
  32) cc=i686-w64-mingw32-gcc wide= ;;
  64) cc=x86_64-w64-mingw32-gcc wide=-Wl,--high-entropy-va ;;
  *) echo "usage: build.sh 32|64 <output .exe> <files>" >&2; exit 2 ;;
esac
$cc -std=gnu11 -O2 -Wall -Wextra -Werror -Wno-format-truncation -D_WIN32_WINNT=0x0601 -mwindows -static "-I$here" \
  "$@" "$here/plat_win.c" "$here/link.c" "$here/topics.c" "$here/reads.c" "$here/steps.c" "$here/stay.c" \
  -o "$out" -lws2_32 -s -Wl,--no-insert-timestamp -Wl,--dynamicbase -Wl,--nxcompat $wide
ls -l "$out"
