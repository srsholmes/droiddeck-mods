/* Objects, names, fields and texts of Unreal Engine 4, read from outside. What is looked for is in fields.h. */
#pragma once
#include "helper.h"

extern uint32_t ue_reads;                      /* how many reads there were: what can wait looks at it */
extern uint32_t ue_ms;                         /* and how long they took, all together */
int ue_read(uint64_t va, void *out, uint32_t n);
#define mem_read(va, out, n) ue_read(va, out, n)

/* What a look found: it FAILED, SHOW it, or WAIT: part of the work is done, ask again. */
enum { FAILED, SHOW, WAIT };

void ue_setup(uint64_t module, uint32_t size); /* a new start of the game: forgets everything */
int ue_still(uint64_t va, void *out, uint32_t n); /* what does not change while it is looked at: read by the page, and a page that was met lately is not read again */
void ue_afresh(void);                          /* such pages are read again */
void ue_forget(void);                          /* after a change of level another class may be where one was */

int ue_tables(void);                           /* finds the names and the objects in the program, a piece at a time */
int ue_instance(uint64_t *out);                /* goes through the objects for the game instance, a piece at a time */
uint32_t ue_objects(void);                     /* how many there are */

uint32_t ue_rows(uint32_t from, uint64_t *out, uint32_t most); /* the objects from this number on, 0: could not be read */

int ue_name(const uint8_t *fname, char out[64]); /* 0: could not be read */
int ue_long_name(const uint8_t *fname, char *out, uint32_t room); /* the same for the id of a table, which is a path */
int ue_name_of(uint64_t obj, char out[64]);
int ue_is(uint64_t obj, const char *cls);      /* it is a thing of this class, or of one that comes from it */
/* Reads a thing up to the last field of `cls`. SHOW: `out` holds all of them, WAIT: the class was new and is known now */
int ue_object(int cls, uint64_t obj, uint8_t *out, uint32_t room);
/* The same for two classes at once that the thing is both of: one read */
int ue_both(int cls, int other, uint64_t obj, uint8_t *out, uint32_t room);
int ue_kept(int cls, uint64_t obj, uint8_t *out, uint32_t room); /* the same with ue_still */
int ue_row(int cls, int list, uint32_t *size); /* the fields of the rows of a list: SHOW, and how many bytes a row has */
int ue_bad(void);                              /* a field the rest can't do without is not as fields.h says */
int ue_odd(int from, int to);                  /* the same for these classes: only the part that needs them is off */
int ue_kind(uint64_t cls, const char *const *names, int n); /* the first of these that the class is or comes from, n: none, -1: could not be read */
extern uint32_t ue_at[], ue_bit[];
#define AT(o, field) ((o) + ue_at[field])
#define PTR(o, field) g64(AT(o, field))
#define BIT_OF(o, field) ((AT(o, field)[0] & ue_bit[field]) != 0)

int ue_list(const uint8_t *list, uint32_t most, uint64_t *at); /* how many, -1: that is no list */
int ue_text(const uint8_t *ftext, char *out, size_t room);     /* 1: as UTF-8, 0: no text there, or not yet. See texts.h */
int ue_words(const uint8_t *fstring, char *out, size_t room);  /* a string itself */
void ue_copy(char *to, size_t room, const char *s);            /* as much of it as fits, and no half letter at the end */
float ue_float(const uint8_t *p);
static inline int ue_ptr(uint64_t p) { return p >= 0x10000 && p < 0x7FFFFFFF0000ull; }
