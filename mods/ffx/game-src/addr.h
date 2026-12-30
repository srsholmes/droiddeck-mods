/* Where Final Fantasy X keeps its state: FFX.exe of 2026-09-10 (Steam build 25501027).
 * Facts about that one build, from RetroWave64's Recomp (MIT, runtime/host/addr/2026-09-10.h) and
 * BaileyPillon's Spira (MIT, bridge/bridge.cpp). See NOTICES.md. The exe moves in memory, so every
 * address is used as module base + (address - IMAGE_BASE). Another build gets its own table. */
#define IMAGE_BASE 0x00400000u
#define PE_TIMESTAMP 0x6AA2219Cu
#define PE_IMAGE_SIZE 0x0237D000u
#define BUILD_NAME "2026-09-10"

/* One block with the battle flag, turn list, save data, bag, names and record pointers. */
#define BLK_LO 0x0112A8E0u
#define BLK_HI 0x01134480u
#define BLK_N (BLK_HI - BLK_LO)
#define BATTLE_MAIN 0x0112A8E0u  /* u8, not 0 in a battle */
#define TURN_LIST 0x0112AA00u    /* 32 x { u8 who, u8, u16 ticks }; 0-17 party, 20+ enemy, 0xFF the end */
#define TURN_PREVIEW 0x0112C9E6u /* u8, the list shows the highlighted command's effect */
#define SAVE_DATA 0x0112CA90u    /* +0 u16 room, +0x0E the area's name number (+0xD4 when +0xD6), +0x1EC script bits, +0xBEC u16 story */
#define SAVE_PRIMERS 0x011307A0u /* u32, a bit per Al Bhed Primer */
#define SAVE_PARTY 0x011307E8u   /* u8 character ids, 0xFF empty; the first 3 in front */
#define PLY_SAVE 0x0113205Cu     /* 0x94 a character: +0x1C HP, MP, max HP, max MP, +0x3E a bit per command learned */
#define PLY_REC 0x94u
#define NAMES 0x01132DDCu        /* 0x14 bytes a character, as the game shows them */
#define PARTY_PTR 0x011334D4u    /* -> 18 battle records */
#define ENEMY_PTR 0x01134468u    /* -> 8 battle records */
#define REC 0xF90u
#define NPARTY 18
#define NENEMY 8

#define SCENE 0x00CCB990u       /* u32, 0x17 at the title */
#define MENU_OPEN 0x00CCB9D0u   /* u8 */
#define BTL_WIN_OPEN 0x023CC08Cu /* u32, not 0 while commands are up; +6 u16 the window with the cursor */
#define BTL_WINDOWS 0x0133C950u /* 0xF0 each: +2 u8 kind, 1 = choosing a target */
#define TARGET_MASK 0x0133D178u /* u32, enemies from bit 20 */
#define TARGET_CHR 0x0133D1F4u  /* u16, 20 + enemy slot */
#define YN_MAP_SYSTEM 0x0193BF80u /* -> +0 map (+8 scene), +4 guide (the mini-map) */
#define ATEL_CTRL 0x01325BA0u   /* the area's script: +0xC.. worker counts, +0x1C workers, +0x48 event */
#define ENCOUNT_MODE 0x00C421D8u /* u32, 0 no random fights, 1 normal, 2 a step counts as ten; the game draws an icon for 0 and 2 */
/* The game's own boosters, u32 each, read off FFX.exe's code */
#define SPEED 0x00CE82B4u        /* 0 normal, 1 twice, 2 four times; 0x6F7340 applies it, and not in films */
#define SUPERCHARGE 0x012FB7CCu  /* 0 or 1: 0x784720 fills HP, MP and Overdrive at each turn */
#define TIME_STOP 0x012FB8FBu    /* u8; the makers' own, known from UnX */
#define AUTO_BATTLE 0x0133D6E0u  /* 0 or 1; the game ends it itself where it must not be */
#define AL_BHED 0x018763E0u      /* 0 as the Primers say, 1 all of it translated, -1 none; 0x906780 looks at it, no save has it */
/* Switches the makers left in, a byte each. Where they are and what they do is known from Kaldaien's UnX. */
#define DEBUG_FLAGS 0x0112A8F8u
#define DEBUG_N 0x1Eu
#define PLY_STATE 0x01132088u   /* u8, 0x94 a character: 0 never met, 0x10 not here now, else in the party */
#define AP_LISTED 0x02310EA0u   /* u8 a character: on the results of this fight; the game clears both before each */
#define AP_EARNS 0x02310EC4u    /* u8 a character: acted, so earns AP */
#define MACRO_DIC 0x01869EB0u   /* -> +0x2C -> the areas' names */
