#!/bin/sh
# Builds game/DISHDS/DISHDS.exe, 32-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 32 ../game/DISHDS/DISHDS.exe game.c ue.c
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/dishonored/game-src/*.[ch] mods/dishonored/game/DISHDS/DISHDS.exe > mods/dishonored/game-src/built.sha256
