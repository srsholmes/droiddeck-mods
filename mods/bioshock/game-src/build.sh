#!/bin/sh
# Builds game/BIOSDS/BIOSDS.exe, 32-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 32 ../game/BIOSDS/BIOSDS.exe game.c ue.c
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/bioshock/game-src/*.[ch] mods/bioshock/game/BIOSDS/BIOSDS.exe > mods/bioshock/game-src/built.sha256
