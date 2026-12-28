#!/bin/sh
# Builds game/GTASADS/GTASADS.exe
exec "$(dirname "$0")/../../../packages/gta-de/native/build.sh" "$(dirname "$0")/game.c" "$(dirname "$0")/../game/GTASADS/GTASADS.exe"
