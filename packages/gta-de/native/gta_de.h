/* What the companions of the three GTA Definitive Edition games share: a helper that starts the game the way
 * Steam would, finds it by its process name and reads it from outside, read only.
 * A game is one table, `const Game GAME` (see mods/gta-sa/game-src/game.c). Everything in it that is not known
 * stays 0 or NO; what depends on it is then left out of the messages, and the page copes. */
#pragma once
#include <string.h>
#include "helper.h"

#ifndef HELPER_VERSION // build.sh passes the version in the mod's companion.json
#define HELPER_VERSION "0.0.0"
#endif
#define NO (-1)

/* ---- where the game keeps its globals: found by the code that uses them */
enum Field {
    F_PLAYERS, F_FOCUS,          /* the players' array; u8 index of the one in play */
    F_RADAR,                     /* blips */
    F_SCRIPT, F_ON_MISSION,      /* script variables; i32 offset of the on-mission variable in them */
    F_PICKUPS,
    F_TAGS, F_TAG_COUNT,         /* first alpha byte; i32 */
    F_HOUR, F_MINUTE, F_DAY,     /* u8 each; day 1 is Sunday */
    F_PED_POOL, F_VEHICLE_POOL, F_OBJECT_POOL, /* pointers to a pool header */
    F_RAMPAGE_MODEL,             /* i16: the number of a model, where the program keeps it */
    F_JUMPS, F_JUMPS_TOTAL, F_RAMPAGES, F_RAMPAGES_TOTAL, /* i32: counters of their own */
    F_AREA,                      /* i32: the building the player is in, 0 is outside; for games that keep it once instead of in each thing */
    F_COUNT
};
typedef struct {
    const char *code;            /* "48 8D 0D ?? ?? ?? ?? 0F B6": must be in the program exactly once */
    int disp, end;               /* address = place of code + end + the i32 at (place + disp) */
    uint32_t seen_at;            /* where it was in the build this was checked with; only logged when it differs */
} Place;

/* ---- how the game's objects look. NO: not known */
typedef struct {
    int player_size, player_ped, player_wanted, player_money;
    int player_max_health, player_max_armour;  /* u8 in the player's record; 0: not known */
    int wanted_stars, wanted_stars_size;       /* 1 or 4 bytes */
    int ped_wanted;                            /* the same pointer, but in the person; 0: it is at player_wanted */
    int entity_matrix;                         /* pointer to a matrix; NO: position and forward are in the entity */
    int matrix_pos, matrix_forward;
    int entity_pos, entity_forward, entity_heading, entity_area; /* heading in radians; area u8, 0 is outside */
    int ped_health, ped_armour;                /* floats */
    int ped_max_health;                        /* float, for games that keep it here and not in the player's record; 0: not known */
    int ped_vehicle, ped_in_vehicle;           /* pointer; u32 tested with the mask */
    uint32_t in_vehicle_mask;
    int ped_weapons, weapon_count, weapon_size, weapon_type, weapon_clip, weapon_total, ped_slot; /* i32s; slot i8 */
    int vehicle_health;
    int blip_count, blip_size, blip_colour, blip_entity, blip_pos, blip_icon, blip_flags, blip_kind;
    uint32_t blip_used, blip_waypoint;         /* bit in blip_flags; bit in blip_kind. kind: display | type << 2 */
    int blip_type, blip_display, blip_in_use, blip_mark; /* GTA III has a member for each: i32 and three u8. 0: they are in flags and kind */
    int ped_size, vehicle_size, object_size;   /* strides of the pools; NO: blips on people, cars and things are left out */
    int pickup_count, pickup_size, pickup_pos, pickup_model, pickup_type, pickup_flags; /* i16 eighths of a metre, i16, u8, u8 */
    int pickup_spot;                           /* the place as three floats; 0: it is at pickup_pos */
    int tag_max, tag_size, tag_done;           /* sprayed when alpha is above this; the entity pointer is 8 before alpha */
} Layout;

/* ---- what can be collected */
typedef struct {
    const char *kind;                          /* the page's name for it */
    int total;
    int model, type;                           /* a pickup: NO matches any; model and type both NO: not a pickup */
    int tags;                                  /* 1: the spray tags */
    int32_t counter, counter_old;              /* found so far, i32 at script space + this; 0: none. _old up to split_build */
    int in_player;                             /* or: found so far, i32 in the player's record; 0: none */
    int total_in_player;                       /* how many there are, next to it; 0: `total` */
    int model_at, counter_at, total_at;        /* or: the F_ place that holds the model, the found and the total; 0: none */
} Collect;

/* ---- pictures and fonts taken from the player's own pak for the page */
typedef struct { const char *path; int max_width; int ink; } Art; /* without ending; ink 1: grey picture, stored small */
enum { ART_ROADS = 2, ART_PATHS };             /* as ink: no picture but the road network of the game's radar, in files path0, path1 ..., stored as "roads"; ART_PATHS: the footpaths in the same files, stored as "paths" */

typedef struct {
    const char *id, *title, *exe;              /* "gta-sa", for the log, "SanAndreas.exe" */
    const char *exe_path, *starter;            /* from the game folder; starter: what Steam starts */
    const char *const *watch;                  /* programs of the launch chain; ends with NULL. A '-' in front: only logged,
                                                  it may outlive the launcher and is no reason to wait */
    int port;
    uint32_t max_image;                        /* no address may lie behind this */
    float world;                               /* the map goes from -world to world */
    int split_build;                           /* third number of the version, for counter_old */
    Place place[F_COUNT];
    Layout at;
    const Collect *collect; int ncollect;
    const char *pak, *oodle;                   /* from the game folder */
    const char *radar;                         /* folder of the flat map's pieces, with the slash */
    const char *radar_blueprint;               /* in it: says where the pieces lie in the world */
    const Art *art; int nart;
    int art_more;                              /* raise it by one when something is added to the list, for players who have an art.bin already; readArt in files.ts has the most it takes */
} Game;
extern const Game GAME;

static inline float gf(const uint8_t *p) { float f; memcpy(&f, p, 4); return f; }

/* ---- unpack.c */
int kraken(const uint8_t *in, int n, uint8_t *out, int size); /* with the game's own unpacker; 1 is good */

/* ---- find.c */
typedef struct {
    int ok;                                    /* the program file could be read */
    uint32_t stamp, image;                     /* must be the same in the running game */
    int version[4];
    uint32_t at[F_COUNT];                      /* 0: not found, or not exactly once */
} Found;
extern const char *const FIELD_NAME[F_COUNT];
int find_all(Found *out);                      /* reads the program file on disk, piece by piece; logs each place */

/* ---- assets.c: the map and the pictures, once, before the game runs */
enum { ASSET_WAITING, ASSET_READY, ASSET_FAILED };
typedef struct { int state; uint32_t stamp; char why[96]; } Asset;
extern Asset MAP, ART;
void assets_make(int skip);                    /* skip: only what is there already; unpacking may have ended the reader before */

/* ---- reader.c */
void reader_busy(void);                        /* between the steps of long work: keeps the link alive */
