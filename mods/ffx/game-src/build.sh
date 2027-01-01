#!/bin/sh
# Builds game/FFXDS/FFXDS.exe and game/fps60_ffx.dll, 32-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 32 ../game/FFXDS/FFXDS.exe game.c art.c boost.c -DHELPER_WRITES -DHELPER_STARTER
i686-w64-mingw32-gcc -std=gnu11 -O2 -Wall -Wextra -Werror -Wno-format-truncation -D_WIN32_WINNT=0x0601 -shared -static fps60.c \
  -o ../game/fps60_ffx.dll -s -Wl,--no-insert-timestamp -Wl,--dynamicbase -Wl,--nxcompat -Wl,--kill-at
# ties them to their source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/ffx/game-src/*.[ch] mods/ffx/game/FFXDS/FFXDS.exe mods/ffx/game/fps60_ffx.dll > mods/ffx/game-src/built.sha256
