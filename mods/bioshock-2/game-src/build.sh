#!/bin/sh
# Builds game/BIO2DS/BIO2DS.exe, 32-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 32 ../game/BIO2DS/BIO2DS.exe game.c ue.c
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/bioshock-2/game-src/*.[ch] mods/bioshock-2/game/BIO2DS/BIO2DS.exe > mods/bioshock-2/game-src/built.sha256
