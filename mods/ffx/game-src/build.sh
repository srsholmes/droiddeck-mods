#!/bin/sh
# Builds game/FFXDS/FFXDS.exe, 32-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 32 ../game/FFXDS/FFXDS.exe game.c art.c boost.c -DHELPER_WRITES -DHELPER_STARTER
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/ffx/game-src/*.[ch] mods/ffx/game/FFXDS/FFXDS.exe > mods/ffx/game-src/built.sha256
