/* Where Sonic Mania 1.06.0503 (Steam, build 3617885, 32 bit) keeps things. Offsets from the start of SonicMania.exe. Facts
 * found by others, no code of theirs: the addresses by mania-mod-loader, whose mark for this build is in this exe; the
 * layouts by the RSDKv5 and Sonic Mania decompilations. game.c checks each of them against Data.rsdk before it is used. */
#pragma once
#define GAME_EXE "SonicMania.exe"
#define BUILD_NAME "1.06.0503"
#define EXE_STAMP 0x5C7E8BA2u
#define EXE_SIZE 0xB56000u

/* the scene */
#define SCENE 0xA535ACu
#define SCENE_N 0x38u
#define SCENE_LIST 0x04u     /* pointer to the entries of all categories */
#define SCENE_POS 0x18u      /* u16, the entry that is loaded */
#define SCENE_STATE 0x36u    /* u8: 0 loading, 1 running, 2 paused, 3 frozen (the pause menu); more: menus of the engine */
#define ENTRY_N 0x4Cu        /* an entry: md5 of the name, */
#define ENTRY_FOLDER 0x30u   /* char 16 */
#define ENTRY_ID 0x40u       /* char 8 */
#define ENTRY_FILTER 0x48u   /* u8 */

/* the entities; slot 0 is the player */
#define ENTITIES 0x469A10u
#define ENTITY_N 0x458u
#define ENTITY_SLOTS 0x940u
#define FIRST_SLOT 0x40u     /* the first one of the scene's own */
#define SCENE_SLOTS 0x800u
#define POS_X 0x00u          /* i32, 16.16 fixed point, as all places */
#define POS_Y 0x04u
#define VEL_X 0x10u          /* a frame, 60 a second */
#define VEL_Y 0x14u
#define CLASS_ID 0x36u       /* u16, 0: nothing there */
#define PLAYER_N 0xDCu
#define P_WHO 0xC0u          /* 1 Sonic, 2 Tails, 4 Knuckles, 8 Mighty, 16 Ray */
#define P_RINGS 0xC4u
#define P_RINGS_LIFE 0xC8u   /* the number of rings of the next extra life: 100, 200, 300; then 1000, which is none */
#define P_LIVES 0xD0u
#define P_SCORE 0xD4u
#define P_SCORE_LIFE 0xD8u   /* the score of the next extra life */
#define THING_ID 0x5Cu       /* of a giant ring and a star post */
#define RING_ON 0x8Cu        /* 0: used, or closed as in Time Attack */
#define POST_HIT 0xD8u       /* u8, a bit for each player who passed it */
#define THING_N 0xDCu

/* the game's list of classes, somewhere in .data; found by the md5 of the name */
#define DATA 0x268000u
#define DATA_N 0x85EFACu
#define CLASS_STATICS 0x34u  /* pointer to the pointer to the class's own variables */
#define SAVE_PTR 0x10u       /* in those of SaveGame: the save that is played */
#define SAVE_AT 0x58u        /* from here on, all i32: */
#define SAVE_N 0x2Cu
#define S_STATE 0x00u
#define S_WHO 0x04u
#define S_LIVES 0x0Cu
#define S_EMERALDS 0x18u     /* a bit for each */
#define S_CONTINUES 0x1Cu
#define S_USED_RINGS 0x28u   /* bits of the giant rings used in this zone */
