/* What the C files of this helper share. Everything but the platform also builds on the Mac, for the tests. */
#pragma once
#include "helper.h" /* game-link/native */

/* ---- art.c: copies pieces of the player's own archives into the cache files */
void art_setup(const char *game_dir, const char *cache_dir);
void art_start(void);  /* once; copies on a thread of its own */
void art_body(Buf *b); /* the fields of the art topic */
