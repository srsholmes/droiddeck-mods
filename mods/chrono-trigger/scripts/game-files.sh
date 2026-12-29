#!/bin/sh
# Makes game-files/ (git-ignored) for the preview from your own copy of the game: scripts/game-files.sh <game folder>
set -e
cd "$(dirname "$0")/.."
mkdir -p game-files/CTDS/cache
for f in core figures paintings monsters0 monsters1 monsters2 monsters3 monsters4 monsters5; do : > "game-files/CTDS/cache/$f.bin"; done
cc -std=gnu11 -O1 -I../../game-link/native -o game-files/make_cache game-src/test/make_cache.c game-src/arc.c
game-files/make_cache "$1" game-files/CTDS/cache
