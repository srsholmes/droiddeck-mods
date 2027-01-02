/* Where he has been lately, for the map. Plain looks in, points out. Nothing is joined over a jump: a new point after one waits
 * until he has moved on from it, as a skater may stand somewhere for a moment before the game puts him where he belongs. */
#pragma once
#include <stdint.h>

enum { RIDE, AIR, BAIL, FOOT, REPLAY };      /* what the skater does */
typedef struct { uint32_t ms; int doing; float speed; float at[3]; } Look; /* cm, cm/s */
#define JUMP_CM 600.0f                       /* so far between two looks: he was put somewhere else */

typedef struct { int32_t at[3]; uint8_t how, cut; } Step; /* decimetres; cut: it does not follow from the one before */
#define WAY_MOST 40
extern Step way[WAY_MOST];                   /* the last ones, oldest first */
extern int nway, way_dir;                    /* way_dir: where he is going, in degrees from X to Y; -1 unknown */
extern uint32_t way_n;                       /* the number of the last one. It only ever grows, so that the page can tell which it has */
extern int32_t way_at[3];                    /* where he is now */

void way_clear(void);                        /* another level, or another start of the game */
void way_cut(void);                          /* what comes now does not follow from what was */
int way_look(const Look *l, const float velocity[3]); /* 1: there is a place to tell */
