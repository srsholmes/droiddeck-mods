/* Where Super Meat Boy 1.2.5 (Steam, 32 bit) keeps things. Offsets from the start of SuperMeatBoy.exe; the image size is
 * how the build is told. Found by others and used here as facts, no code: the LiveSplit autosplitter of negative-seven and
 * the reconstruction Super-Meat-Boy-ReGrinded. Where only one of them names a place, it says (1). */
#pragma once
#define GAME_EXE "SuperMeatBoy.exe"
#define BUILD_NAME "1.2.5"
#define EXE_SIZE 0x33C000u

/* read as one block */
#define GLOBALS 0x30A1C8u
#define GLOBALS_N 0x1BCu
#define SHOWN 0x000u        /* byte, 1: a level is on the screen */
#define DATA_PTR 0x1B8u     /* 0x30A380, the player's progress */
#define MENU_PTR 0x30AC90u
#define RESULT 0x2F6ABCu    /* float: the time when Bandage Girl was reached, 1e8 before that */
#define PENDING 0x2F66FCu  /* 1 from a level's start until its time is recorded; stays 0 through the replay, checked in the game */
#define CHAPTER 0x2F79ACu   /* the chapter picked; only compared with AT_CHAPTER, for the log */

/* the menu object */
#define MENU_WORLD 0x38Cu   /* (1) 0 light, 1 dark on the level select */
#define MENU_LEVEL 0x8DCu   /* the pad picked, 99 the boss */
#define MENU_STATE 0x8E0u   /* 0 none: a level is played */

/* the progress object; its first part is laid out as in savegame.dat */
#define LOADED 0x5Cu        /* (1) 1: the save was read */
#define LEVELS 0x60u        /* 600 of { float time; u32 flags; u32 } */
#define NLEVELS 600
#define TAIL 0x38ACu        /* from here on read as one block */
#define TAIL_N 0xACu
#define DEATHS 0x00u        /* 0x38AC */
#define AT_CHAPTER 0x10u    /* (1) 0x38BC */
#define AT_WORLD 0x14u      /* 0x38C0 */
#define AT_LEVEL 0x18u      /* (1) 0x38C4 */
#define CHAPTERS 0x20u      /* 0x38CC, 10 of 12 bytes, the first unused: light, dark, bandages, warp levels, u16 flags, warps */
#define UNLOCKS 0xA8u       /* 0x3954, bit n: chapter n + 1 */
