/* Objects, names and texts of the game's engine, read from outside. Fields are found by their names (fields.h). */
#pragma once
#include "helper.h"

/* What a look found: it FAILED, SHOW it, or WAIT: a class is still being gone through, or not everything has been read yet. */
enum { FAILED, SHOW, WAIT };

void ue_setup(uint32_t module);     /* a new start of the game: forgets everything */
void ue_forget(void);               /* after a load another class may be where one was */
void ue_forget_names(void);         /* a number may stand for another name in another level */
void ue_round(void);                /* at the start of each look */
int ue_readable(uint32_t class_ptr); /* 1: what this class comes from is known, so ue_from() was no guess */
int ue_from(int cls, uint32_t class_ptr); /* this class is, or comes from, that one */
int ue_class(int cls, uint32_t class_ptr); /* SHOW: it does, and all fields of `cls` are found */
int ue_find(int most);              /* goes through at most this many fields of the classes asked for; 1 while some are left */
int ue_bad(int cls);                /* a field of `cls` is not as fields.h says, or could not be read */
uint32_t ue_end(int cls);           /* how much of a thing has to be read for the fields of this class */

/* the fields of a thing whose first bytes are at `o` */
extern uint32_t ue_at[], ue_bit[];
#define AT(o, field) ((o) + ue_at[field])
#define U32(o, field) g32(AT(o, field))
#define BIT(o, field) (U32(o, field) & ue_bit[field] ? 1 : 0)
float ue_float(const uint8_t *p);

/* Reads a thing of this class. SHOW: `out` holds all fields of `cls` */
int ue_object(int cls, uint32_t obj, uint8_t *out, uint32_t room);
/* The same for the values things of the class `class_ptr` start with, which are where its name and texts are */
int ue_defaults(int cls, uint32_t class_ptr, uint8_t *out, uint32_t room);

/* the class with the name at `head`, or 0: not loaded, or there is none */
uint32_t ue_find_class(const uint8_t *head);
int ue_same(const char *a, const char *b); /* large and small letters are the same, as for the game */

int ue_name(const uint8_t *head, char out[64]);     /* the name whose two words (which, number) are at `head`; "" for none */
int ue_name_of(uint32_t obj, char out[64]);
/* a text whose three words (where, letters, room) are at `head`, as UTF-8, cut to fit. New lines become U+2029. 0: no text */
int ue_text(const uint8_t *head, char *out, uint32_t size);
/* a list whose three words are at `head`: how many entries, at most `most`, -1 when it makes no sense */
int ue_list(const uint8_t *head, int most, uint32_t *at);
void odd(const char *what, uint32_t value); /* logs a value that is left out, the first few times */
