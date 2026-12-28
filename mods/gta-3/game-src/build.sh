#!/bin/sh
# Builds game/GTA3DS/GTA3DS.exe with the version in companion.json, and notes what it was built from.
set -e
cd "$(dirname "$0")/../../.."
packages/gta-de/native/build.sh mods/gta-3/game-src/game.c mods/gta-3/game/GTA3DS/GTA3DS.exe
shasum -a 256 game-link/native/*.[ch] packages/gta-de/native/*.[ch] mods/gta-3/game-src/*.c mods/gta-3/game/GTA3DS/GTA3DS.exe >mods/gta-3/game-src/built.sha256
