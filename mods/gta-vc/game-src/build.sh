#!/bin/sh
# Builds game/GTAVCDS/GTAVCDS.exe
exec "$(dirname "$0")/../../../packages/gta-de/native/build.sh" "$(dirname "$0")/game.c" "$(dirname "$0")/../game/GTAVCDS/GTAVCDS.exe"
