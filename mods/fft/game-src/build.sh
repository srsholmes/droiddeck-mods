#!/bin/sh
# Builds game/FFTDS/FFTDS.exe, 64-bit as the game is. Needs mingw-w64 (brew install mingw-w64).
set -e
cd "$(dirname "$0")"
../../../game-link/native/build.sh 64 ../game/FFTDS/FFTDS.exe game.c find.c
# ties the exe to its source; src/game-side.test.ts checks it
cd ../../..
shasum -a 256 game-link/native/*.[ch] mods/fft/game-src/*.[ch] mods/fft/game/FFTDS/FFTDS.exe > mods/fft/game-src/built.sha256
