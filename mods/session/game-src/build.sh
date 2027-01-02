#!/bin/sh
# Builds game/SESSIONDS/SESSIONDS.exe, 64-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 64 ../game/SESSIONDS/SESSIONDS.exe game.c shapes.c texts.c things.c ue4.c way.c work.c
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/session/game-src/*.[ch] mods/session/game/SESSIONDS/SESSIONDS.exe >mods/session/game-src/built.sha256
