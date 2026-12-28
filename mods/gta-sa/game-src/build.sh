#!/bin/sh
# Builds game/GTASADS/GTASADS.exe with the version in companion.json, and notes what it was built from.
set -e
cd "$(dirname "$0")/../../.."
packages/gta-de/native/build.sh mods/gta-sa/game-src/game.c mods/gta-sa/game/GTASADS/GTASADS.exe
shasum -a 256 game-link/native/*.[ch] packages/gta-de/native/*.[ch] mods/gta-sa/game-src/*.c mods/gta-sa/game/GTASADS/GTASADS.exe >mods/gta-sa/game-src/built.sha256
