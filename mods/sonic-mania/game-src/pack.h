/* Reads Data.rsdk, the game's one file: names are kept as md5, some files are scrambled. And what it needs of the files
 * in it: the scene list, and where the giant rings, star posts and the goal of an act are. */
#pragma once
#include <stddef.h>
#include <stdint.h>

void md5(const void *data, size_t n, uint8_t out[16]);

int pack_open(void);                               /* reads the directory; 0 if this is not such a file */
uint8_t *pack_get(const char *name, size_t *n);    /* one file, readable, to be freed; NULL if it is missing or damaged */

#define MAX_SCENES 256
typedef struct {
    char folder[16], id[8];
    char zone[33], act[9]; /* "Green Hill", "1"; act is empty for a zone without acts */
    uint8_t filter;        /* 3 Mania Mode, 5 Encore Mode, 0xFF all: which objects are there */
    uint8_t category;
} SceneEntry;
enum { MANIA, ENCORE, SPECIAL, SPHERES, PINBALL, PRESENTATION, OTHER };
typedef struct {
    int n;
    SceneEntry at[MAX_SCENES];
    int nnames;
    uint8_t names[256][16]; /* md5 of the classes every stage has */
} GameConfig;
int read_config(const uint8_t *b, size_t n, GameConfig *g);

enum { RING, POST, GOAL };
#define MAX_THINGS 48
typedef struct {
    int kind, slot; /* the slot it gets in the game's memory */
    int32_t x, y;   /* 16.16 */
    int32_t id;
} Thing;
typedef struct {
    int w, h; /* of the ground, in tiles of 16 pixels */
    int n;
    Thing at[MAX_THINGS];
} Act;
/* stage: the act's StageConfig.bin, scene: its Scene<id>.bin. 0 if one of them can't be read. */
int read_act(const GameConfig *g, const uint8_t *stage, size_t nstage, const uint8_t *scene, size_t nscene, uint8_t filter, Act *a);
