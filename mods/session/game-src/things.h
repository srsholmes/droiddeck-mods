/* What the level that is loaded holds: its shapes, and what the game itself marks: rails, some ledges, the places of challenges,
 * stops with their names, ways to other levels, the shop, those who give quests. Read once, a little at every look. When something is not as expected this
 * turns itself off, and the rest goes on. */
#pragma once
#include "ue4.h"

enum { RAIL, LEDGE, CHALLENGE, WAY_OUT, SHOP, QUEST, NTHINGS };
enum { THINGS_WAITING, THINGS_READING, THINGS_DONE, THINGS_OFF };
typedef struct { uint8_t kind; uint16_t n; uint32_t from; uint64_t part; char name[120]; } Thing; /* n points from number `from` on; part: of the level */
#define THINGS_MOST 2500
#define KNOTS_MOST 12000
extern Thing things[THINGS_MOST];
extern int32_t knots[KNOTS_MOST][3];         /* decimetres */
extern int nthings, things_state, things_full; /* full: a limit was reached, there is more */
extern int things_partly;                    /* it is still read, but what there is by now is worth telling */
extern uint32_t things_found[NTHINGS];
extern const char *things_note, *shapes_note; /* why it is off */
extern uint64_t things_quests, things_challenges; /* the game's own managers of them, as soon as they were met */

void things_clear(uint32_t now);             /* another level */
/* Missions that somebody in the level has to give: the game's definition of each, and who */
typedef struct { uint64_t quest, part; char giver[64]; } Offer;
#define OFFERS_MOST 64
extern Offer offers[OFFERS_MOST];
extern int noffers;

int things_due(uint32_t now);                /* there is something to read */
/* A few reads more. level: the one the skater is in, root: his own place, to compare with. 1: there is something to tell */
int things_look(uint64_t level, uint64_t root, uint32_t now);

/* Only when the file probe.txt lies in the helper's folder and begins with "probe": counts, once, all things the game holds of
 * the classes that could matter for the map, and writes that with some places into the log. The page can't ask for it. */
extern int probe_on;      /* the file is there */
void probe_setup(void);
void probe_look(void);
