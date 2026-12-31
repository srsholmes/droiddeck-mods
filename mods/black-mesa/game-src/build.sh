#!/bin/sh
# Builds game/BMDS/BMDS.exe, 32-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 32 ../game/BMDS/BMDS.exe -include "$PWD/insecure_win.h" game.c layout.c insecure.c insecure_win.c
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/black-mesa/game-src/*.[ch] mods/black-mesa/game/BMDS/BMDS.exe > mods/black-mesa/game-src/built.sha256
