#!/bin/sh
# build.sh <game table .c> <output .exe>: makes a game's helper, 64-bit as the games are. Needs mingw-w64 (brew install mingw-w64).
set -e
table=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
out=$(cd "$(dirname "$2")" && pwd)/$(basename "$2")
cd "$(dirname "$0")"
x86_64-w64-mingw32-gcc -std=gnu11 -O2 -Wall -Wextra -Werror -Wno-format-truncation -D_WIN32_WINNT=0x0601 -mwindows -static -I. \
  plat_win.c reader.c assets.c find.c link.c text.c "$table" -o "$out" -lws2_32 -s -Wl,--no-insert-timestamp -Wl,--dynamicbase -Wl,--nxcompat -Wl,--high-entropy-va
ls -l "$out"
