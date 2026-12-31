/* Where Black Mesa keeps its numbers. No address is written down here: layout.c works them out from the player's own
 * client.dll and engine.dll, read from disk, by the names those two carry for their own use. A build in which the names or
 * the few instructions looked for are not found, or do not agree with each other, is not read. */
#pragma once
#include <stddef.h>
#include <stdint.h>

/* A program as it lies on disk. Addresses are from its start, as it is loaded. */
typedef struct { uint32_t at, n, disk, disk_n; int code, writes; } Part;
typedef struct { const uint8_t *f; size_t n; uint32_t base, stamp, size; int parts; Part part[16]; } Program;

typedef struct {
    uint32_t stamp, size;
    uint32_t player;                         /* the table of functions every C_BlackMesaPlayer starts with */
    uint32_t list, mask, shift;              /* pointer to the list of things; how a handle is split into place and serial number */
    /* inside the player */
    uint32_t health, ammo, active, suit, armour; /* armour: 0 when this build does not name it */
    /* inside a weapon */
    uint32_t primary, secondary, clip;
} Client;

typedef struct {
    uint32_t stamp, size;
    uint32_t state;                          /* 6: in a level */
    uint32_t slot;                           /* our own number among the players, from 0 */
    uint32_t level;                          /* its name, up to 64 bytes */
    uint32_t channel;                        /* pointer to the connection to the server */
    uint32_t channel_kind, remote;           /* its table of functions; where in it stands 1 when the server is this very program */
} Engine;

#define AMMO_KINDS 32
#define LEVEL_N 64u
#define IN_LEVEL 6u
/* The list of things: 4 bytes, then for each: pointer, serial number, two more pointers. */
#define THING(i) (4u + 16u * (i))

/* NULL when all was found, else why not. */
const char *find_client(const uint8_t *file, size_t n, Client *c);
const char *find_engine(const uint8_t *file, size_t n, Engine *e);
