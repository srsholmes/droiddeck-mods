#!/bin/sh
# Builds game/FFTDS/FFTDS.exe, 64-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
x86_64-w64-mingw32-gcc -std=gnu11 -O2 -Wall -Wextra -Werror -Wno-format-truncation -D_WIN32_WINNT=0x0601 -mwindows -static \
  plat_win.c game.c link.c find.c -o ../game/FFTDS/FFTDS.exe -lws2_32 -s -Wl,--no-insert-timestamp -Wl,--dynamicbase -Wl,--nxcompat -Wl,--high-entropy-va
ls -l ../game/FFTDS/FFTDS.exe
