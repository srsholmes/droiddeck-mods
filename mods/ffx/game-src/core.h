/* What the C files of this helper share. Everything but the platform also builds on the Mac, for the tests. */
#pragma once
#include "helper.h" /* game-link/native */

/* ---- boost.c: the only part that writes to the game, and only what was tapped on the page */
int boost_do(char *line, uint32_t base);  /* a line of the page; 1 when something was asked for */
int boost_look(Buf *b, uint32_t base, int fight); /* the fields of the boosters topic; 0 if they can't be read */
void boost_unfreeze(uint32_t base);       /* the page is about to lose its buttons: time runs again, if it was stopped there */
void boost_forget(void);                  /* another game */

/* ---- art.c: copies pieces of the player's own archives into the cache files */
void art_setup(const char *game_dir, const char *cache_dir);
void art_start(void);  /* once; copies on a thread of its own */
void art_body(Buf *b); /* the fields of the art topic */
