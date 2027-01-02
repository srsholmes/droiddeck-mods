/* Texts of the game, also those that it has not shown yet: they still lie in a table of strings, in the language of the player.
 * The table is found by way of a text that was shown, or among all objects. */
#pragma once
#include "ue4.h"

void texts_clear(void);                                    /* another start of the game */
int texts_get(const uint8_t *ftext, char *out, size_t room); /* SHOW, WAIT: its table is not read yet, FAILED: there is none */
void texts_again(void);                                    /* another level is loaded: a table that was met nowhere may be there now */
extern uint32_t texts_news;                                /* counts the tables that were read or given up: it is worth asking again */
int texts_near(void);                                      /* a table is asked for whose place is known: that takes only a moment */
int texts_busy(void);                                      /* there is something to read for a text that was asked for */
void texts_look(void);                                     /* one step on the way to it: a few reads */
