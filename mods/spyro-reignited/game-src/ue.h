/* Unreal Engine 4.19 from outside: names, and where a class keeps a field. ue.c */
#pragma once
#include "helper.h"

#define NAME_N 64
typedef struct { const char *name; int32_t at; } Field; /* at: -1 until it was found */

int is_pointer(uint64_t p);
int read_ptr(uint64_t va, uint64_t *p);             /* 0 also when it holds no pointer */
/* A list: where it starts and how many it has; 0 when unreadable, more than `most`, or not a list. An empty one is fine. */
int list_at(const uint8_t *head, uint64_t *data, uint32_t *n, uint32_t most);
int text_at(const uint8_t *head, char *out, uint32_t n); /* of an FString; cut to fit, letters beyond ASCII become '?' */

/* Looks for the table of names in what the program can write to. 1: found. It takes some seconds and calls `breathe`,
 * which ends the search with a 0. */
int names_find(uint64_t base, uint32_t near_to, int (*breathe)(void));
void names_forget(void);
int name_of(uint32_t index, char out[NAME_N]);
int class_of(uint64_t object, uint64_t *cls, char name[NAME_N]);
/* Fills the places of the named fields of a class and its parents; gives how many are still missing, -1 if it can't be read. */
int fields_find(uint64_t cls, Field *f, int n, int (*breathe)(void));

/* The used elements of a map, copied; free() it. NULL with *n 0 when it is empty, NULL with *n 1 when it can't be read. */
uint8_t *map_read(const uint8_t *head, uint32_t size, uint32_t most, uint32_t *n);
