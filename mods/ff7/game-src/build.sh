#!/bin/sh
# Builds game/ff7/workingdir/msacm32.dll. Needs mingw-w64 (brew install mingw-w64).
set -eu
cd "$(dirname "$0")"
out=../game/ff7/workingdir
mkdir -p "$out"
i686-w64-mingw32-gcc -std=c11 -O2 -Wall -Wextra -Werror -shared -static -static-libgcc -s -Wl,--no-insert-timestamp -Wl,--kill-at \
  -o "$out/msacm32.dll" main.c reader.c boosters.c msacm32.def -lws2_32 -luser32
ls -l "$out/msacm32.dll"

# src/game-side.test.ts compares this list, so a DLL that does not match its source cannot be merged.
(cd ../../.. && shasum -a 256 mods/ff7/game-src/*.c mods/ff7/game-src/*.h mods/ff7/game-src/*.def mods/ff7/game/ff7/workingdir/msacm32.dll) >built.sha256
