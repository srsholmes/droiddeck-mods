/* Where the game's objects are, from its program on disk. */
#pragma once
#include <stddef.h>
#include <stdint.h>

typedef struct {
    uint32_t map, obj;             /* from the start of the program in memory */
    uint32_t data, data_n;         /* the part where the program keeps what changes; the game object is somewhere in it */
    char version[12];              /* "2.4.4", or empty */
} Found;
/* NULL when found, else why not. */
const char *find(const uint8_t *exe, size_t n, Found *out);
