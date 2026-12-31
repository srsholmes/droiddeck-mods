#!/bin/sh
# Builds game/SMDS/SMDS.exe, 32-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 32 ../game/SMDS/SMDS.exe game.c pack.c
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/sonic-mania/game-src/*.[ch] mods/sonic-mania/game/SMDS/SMDS.exe > mods/sonic-mania/game-src/built.sha256
