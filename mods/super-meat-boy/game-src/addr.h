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
#define LEAVING 0x018u      /* 0x30A1E0, 1 while the screen is covered on the way to another level */
#define DATA_PTR 0x1B8u     /* 0x30A380, the player's progress */
#define MENU_PTR 0x30AC90u  /* read as one block up to RACE */
#define RACE 0x18u          /* 0x30ACA8: a race against the clock, whose times are not kept */
#define MENU_PTR_N 0x1Cu
#define FINISH 0x2F66FCu    /* read as one block */
#define FINISH_N 0x3CCu
#define PENDING 0x000u      /* 1 from a level's start until its time is recorded; stays 0 through the replay, checked in the game */
#define RESULT 0x3C0u       /* 0x2F6ABC, float: the time when Bandage Girl was reached, 1e8 before that */
#define WHO 0x3C8u          /* the character that reached her */
#define CHAPTER 0x2F79ACu   /* the chapter picked; only compared with AT_CHAPTER, for the log */

/* the menu object */
#define MENU_WORLD 0x38Cu   /* (1) 0 light, 1 dark on the level select */
#define MENU_SIGN 0x8CCu    /* the sign stood on: u32 number, u32 kind; seen in the game */
#define SIGN_ZONE 3u        /* the kind of a warp zone's sign, whose number is the zone's, from 0; levels have 0 */
#define MENU_LEVEL 0x8DCu   /* the pad picked, 99 the boss; does not follow onto a warp zone's sign */
#define MENU_STATE 0x8E0u   /* 0 none: a level is played */
#define MENU_REPLAY 0x1038u /* u16, not 0: a saved replay is watched */
#define MENU_N (MENU_REPLAY + 2 - MENU_LEVEL)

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
