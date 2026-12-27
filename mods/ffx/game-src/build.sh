#!/bin/sh
# Builds game/FFXDS/FFXDS.exe, 32-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
i686-w64-mingw32-gcc -std=gnu11 -O2 -Wall -Wextra -Werror -Wno-format-truncation -D_WIN32_WINNT=0x0601 -mwindows -static \
  plat_win.c game.c link.c art.c -o ../game/FFXDS/FFXDS.exe -lws2_32 -s -Wl,--no-insert-timestamp -Wl,--dynamicbase -Wl,--nxcompat
ls -l ../game/FFXDS/FFXDS.exe
