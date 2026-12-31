/* Objects, names and texts of the Unreal engine, read from outside. */
#pragma once
#include "helper.h"

void ue_setup(uint32_t module);     /* a new start of the game: forgets everything */
/* 1: this class is, or comes from, the one of addr.h, and all its fields are where addr.h says.
 * 0: not known yet (ue_check() goes on with it), another class, or a field is elsewhere. */
int ue_is(int cls, uint32_t class_ptr);
int ue_from(int cls, uint32_t class_ptr); /* this class is, or comes from, that one; its fields may still be unchecked */
int ue_bad(int cls);                /* a field of it is elsewhere, or missing */
void ue_forget(void);               /* after a load another class may be where one was */
/* Goes up by one for each name or class met for the first time, about four reads each. The caller sets it to 0 and stops
 * when it is high: what was met stays known until ue_forget(), so going on later is cheap. */
extern int ue_cost;
int ue_asked(void);                 /* 1 while a class waits for ue_check() */
int ue_check(int most);             /* goes through at most this many fields of the classes asked for; 1 while some are left */
int ue_name(const uint8_t *head, char out[64]);     /* the name whose two words (which, number) are at `head` */
int ue_name_now(const uint8_t *head, char out[64]); /* the same, read from the game even when it is known */
int ue_class_name(uint32_t class_ptr, char out[64]);
#define TEXT_MOST 1200              /* letters; the game's longest goal has 658 in English */
/* a text whose three words (where, letters, room) are at `head`, as UTF-8 on one line, cut to fit. 0: could not be read, or is no text */
int ue_text(const uint8_t *head, char *out, uint32_t size);
/* the values a new object of this class starts with, from byte `at` on. 0: could not be read, or they are fewer */
int ue_default(uint32_t class_ptr, uint32_t at, void *out, uint32_t n);
/* the class with the name at `head`, or 0: not loaded, or there is none */
uint32_t ue_class(const uint8_t *head);
int ue_same(const char *a, const char *b); /* large and small letters are the same, as for the game */
/* a list whose three words are at `head`: how many entries, -1 when it makes no sense */
int ue_list(const uint8_t *head, int most, uint32_t *at);
void odd(const char *what, uint32_t value); /* logs a value that is left out, the first few times */
