#!/bin/sh
# Builds game/VVVVVVDS/VVVVVVDS.exe, 32-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 32 ../game/VVVVVVDS/VVVVVVDS.exe game.c find.c
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/vvvvvv/game-src/*.[ch] mods/vvvvvv/game/VVVVVVDS/VVVVVVDS.exe > mods/vvvvvv/game-src/built.sha256
