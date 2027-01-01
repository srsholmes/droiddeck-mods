#!/bin/sh
# Builds game/SPYRODS/SPYRODS.exe, 64-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 64 ../game/SPYRODS/SPYRODS.exe game.c ue.c
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/spyro-reignited/game-src/*.[ch] mods/spyro-reignited/game/SPYRODS/SPYRODS.exe > mods/spyro-reignited/game-src/built.sha256
