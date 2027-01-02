/* The level as boxes seen from above: every mesh that stands in it is one, turned as the mesh is. Collected by things.c. */
#pragma once
#include "ue4.h"

typedef struct { float q[4], at[3], size[3]; } Place;      /* how a piece is turned, where it is, how large */
int place_from(const uint8_t *b, Place *p);                /* as the game keeps it; 0: it is none */
void place_turn(const Place *p, const float in[3], float out[3]); /* from the piece into the level */

enum { SOLID, TREE, GREEN };                               /* GREEN: grass and low bushes */
typedef struct { float origin[3], half[3]; int green, what; } Mesh; /* green: of something that grows */

/* What a mesh is, by the words in the name its makers gave it. The page draws each in its own way; the numbers are in protocol.ts */
enum { PLAIN, HOUSE, STREET, PAVED, STAIRS, RAILING, EDGE, BENCH, PLANTER, BARRIER, WATER, LAWN, POLE, CAR, KERB, RAMP, STATUE };
int what_is(const char *name);

#define WORLD_CM 2200000.0f
#ifndef BOXES_KEPT
#define BOXES_KEPT 60000
#endif
#ifndef BOXES_MOST
#define BOXES_MOST 13000   /* that are sent: the line must not get too long. The smallest are left out */
#endif
#define BOXES_ROOM 450000  /* bytes they take in the line, which is not sent at all when it is longer than the link allows */
extern int nboxes, boxes_full, boxes_cut; /* full: not all were kept; cut: not all fit into the last message */
void boxes_clear(void);
void boxes_drop(uint64_t part);                            /* this part of the level is gone */
/* One mesh, or one of many: then `row` is its matrix */
void boxes_take(uint64_t part, const Mesh *m, const Place *p, const uint8_t *row);
int boxes_put(Buf *b);                                     /* the two lists of the message, without what nobody can see from above. How many */
