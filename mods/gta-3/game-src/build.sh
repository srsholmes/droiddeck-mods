#!/bin/sh
# Builds game/GTA3DS/GTA3DS.exe
exec "$(dirname "$0")/../../../packages/gta-de/native/build.sh" "$(dirname "$0")/game.c" "$(dirname "$0")/../game/GTA3DS/GTA3DS.exe"
