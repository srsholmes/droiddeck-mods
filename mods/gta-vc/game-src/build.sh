#!/bin/sh
# Builds game/GTAVCDS/GTAVCDS.exe with the version in companion.json, and notes what it was built from.
set -e
cd "$(dirname "$0")/../../.."
packages/gta-de/native/build.sh mods/gta-vc/game-src/game.c mods/gta-vc/game/GTAVCDS/GTAVCDS.exe
shasum -a 256 game-link/native/*.[ch] packages/gta-de/native/*.[ch] mods/gta-vc/game-src/*.c mods/gta-vc/game/GTAVCDS/GTAVCDS.exe >mods/gta-vc/game-src/built.sha256
