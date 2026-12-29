#!/bin/sh
# Builds game/CTDS/CTDS.exe, 32-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 32 ../game/CTDS/CTDS.exe game.c arc.c
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/chrono-trigger/game-src/*.[ch] mods/chrono-trigger/game/CTDS/CTDS.exe > mods/chrono-trigger/game-src/built.sha256
