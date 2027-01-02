/* The missions the player has, and the tricks somebody once did at a place: which there are and which of them the player did.
 * What he has comes from his profile, as the game would write it into his save; names and texts from the game's own definitions. */
#pragma once
#include "ue4.h"

enum { WORK_WAITING, WORK_READING, WORK_DONE, WORK_OFF };
#define STEPS_MOST 16
typedef struct {
    char about[400], level[64], giver[64], node[64], place[2][64];
} Stage;
typedef struct {
    char id[64];
    int tracked, at, part, nsteps, good, owes; /* at: the step that is on; part: how much of it is read; good: all of it; owes: some words wait for their table */
    uint32_t done;                       /* a bit for each step */
    char target[64], title[200], about[700], level[64];
    Stage step[STEPS_MOST];
} Mission;
#define MISSIONS_MOST 40
extern Mission missions[MISSIONS_MOST];
extern int nmissions, missions_state;
extern const char *missions_note;
typedef struct { char id[64], giver[64], level[64], title[200], about[700]; } Chance; /* a mission that somebody here has for him */
extern Chance chances[];
extern int nchances, chances_known;     /* known: who has what was gone through once in this level */

#define ROUTE_MOST 6
typedef struct {
    char id[64], level[64], title[200], about[300];
    char route[ROUTE_MOST][2][48];       /* where from and where to, by the names of the places in the level */
    int nroute;
} Classic;
typedef struct { char id[64]; int done, nroute; char route[ROUTE_MOST][2][48]; } Kept; /* what the profile has of one */
#define CLASSICS_MOST 800
extern Classic classics[CLASSICS_MOST];
extern Kept kept[CLASSICS_MOST];
extern int nclassics, nkept, classics_state, kept_state;
extern int classics_listed, kept_once;   /* all are there, though words may be missing; all that the profile holds was read once */
extern const char *classics_note, *kept_note;

void work_clear(void);                                 /* another start of the game */
void work_level(void);                                 /* another level */
void work_pause(void);                                 /* nobody looked for a while */
/* Where to look: the game instance, its managers or 0; searched: the level was gone through for them */
typedef struct { uint64_t inst, quests, challenges; int searched; } Seek;
/* One step, a few reads. Which lists are new: bits of the following */
enum { NEW_MISSIONS = 1, NEW_CLASSICS = 2, NEW_KEPT = 4 };
int work_look(const Seek *w, uint32_t now);
int work_due(const Seek *w, uint32_t now);             /* there is something to read just now */
int work_other_save(void);                             /* the profile holds more than one, and which is played is a guess */
