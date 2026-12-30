#!/bin/sh
# Builds game/SMBDS/SMBDS.exe, 32-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 32 ../game/SMBDS/SMBDS.exe game.c
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/super-meat-boy/game-src/*.[ch] mods/super-meat-boy/game/SMBDS/SMBDS.exe > mods/super-meat-boy/game-src/built.sha256
