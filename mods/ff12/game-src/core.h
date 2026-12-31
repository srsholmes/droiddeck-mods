/* What the C files of this helper share. Everything but the platform also builds on the Mac, for the tests. */
#pragma once
#include "helper.h" /* game-link/native */
#include "addr.h"

uint64_t at(uint32_t address); /* where something of the program is now */

/* HP as the game counts it: two statuses change the most one can have. 0 when the numbers make no sense */
int health(const uint8_t *record, uint32_t *hp, uint32_t *max);

/* ---- target.c: whom the party is about to act on */
typedef struct { uint32_t id; int leader; } Fighter;
/* handles: HANDLES_N bytes from HANDLES, just read. 1: b has the fields of the topic; 0: could not be read */
int target_look(Buf *b, const Fighter *f, int n, const uint8_t *handles);
void target_forget(void);

/* ---- pieces.c: which of the player's own files the page needs */
void pieces_setup(const char *game_dir, const char *own_dir);
