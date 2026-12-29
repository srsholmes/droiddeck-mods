#!/bin/sh
# Builds ../game/version.dll. Needs llvm-mingw (https://github.com/mstorsjo/llvm-mingw); LLVM_MINGW names its folder.
# mingw-w64's GCC will not do: it has no __try.
set -eu
cd "$(dirname "$0")"
bin="${LLVM_MINGW:-$HOME/Work/personal/toolchains/llvm-mingw-20261104}/bin"
# The log names this, so a log says which sources it came from.
hash=$(cat main.c reader.c reader.h pictures.c pictures.h picture-list.h version.def | shasum -a 256 | cut -c1-64)
"$bin/x86_64-w64-mingw32-clang" -std=gnu11 -O2 -Wall -Wextra -Werror -Wno-gnu-statement-expression -fms-extensions \
  -DSOURCE_HASH="\"$hash\"" -shared -static -s -Wl,--no-insert-timestamp -Wl,--kill-at \
  -o ../game/version.dll main.c reader.c pictures.c version.def -lws2_32 -luser32
count=$("$bin/llvm-objdump" -p ../game/version.dll | grep -cE '^ +[0-9]+ +0x[0-9a-f]+ +(GetFileVersionInfo|Ver)')
[ "$count" = 17 ] || { echo "expected 17 exports, found $count" >&2; exit 1; }
: >../game/ori-wotw-companion.log
# game-side.test.ts compares this with the files, so a forgotten build is noticed.
(cd ../../.. && shasum -a 256 mods/ori-wotw/game-src/*.c mods/ori-wotw/game-src/*.h mods/ori-wotw/game-src/*.def mods/ori-wotw/game/version.dll) >built.sha256
ls -l ../game
