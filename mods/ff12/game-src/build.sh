#!/bin/sh
# Builds game/x64/FF12DS/FF12DS.exe, 64-bit as the game is. It writes to it once, before the game's first instruction (start.c). Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 64 ../game/x64/FF12DS/FF12DS.exe game.c target.c pieces.c start.c -include start.h ../../../game-link/vbf/vbf.c -I../../../game-link/vbf
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] game-link/vbf/*.[ch] mods/ff12/game-src/*.[ch] mods/ff12/game/x64/FF12DS/FF12DS.exe > mods/ff12/game-src/built.sha256
