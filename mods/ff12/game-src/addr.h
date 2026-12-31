/* Where build 1.0.4.0 of FFXII_TZA.exe keeps things, as it is when loaded at IMAGE_BASE; at() moves an address to where
 * the program really is. All of it was found by Cybranfox: game-script/core/ThorCompanion-core.lua of the FFXII Thor
 * Companion 0.17.0-beta (MIT), see NOTICES.md. The arrangement into a few large reads is ours. */
#pragma once

#define BUILD_NAME "1.0.4.0"
#define PE_TIMESTAMP 1573552087u
#define IMAGE_BASE 0x120000ull

/* ---- the save as it is loaded */
#define SAVE_PTR 0x2EBF190u     /* u64: points to SAVE once a save is loaded */
#define SAVE 0x21B290Cu
#define SAVE_MAGIC 0x05071901u  /* the first word of it */
#define SAVE_N 0x7388u          /* as much of it as we read, in one go */
/* offsets in it */
#define MEMBERS 0x8u            /* 0x1C8 bytes a person */
#define MEMBER_N 0x1C8u
#define ITEMS 0x4748u           /* 64 u16: low 10 bits how many, high 6 how many are spoken for */
#define KEY_ITEMS 0x4F80u       /* 4 u16 */
#define PARTY_SLOTS 0x5A5Au     /* 4 u16, the low byte is who; 0xFF nobody */
#define LEADER 0x5AA4u
#define GAMBITS 0x5B10u         /* 0x9C bytes a person: three sets of 12 {condition, action}, u16 switches, u8 - */
#define GAMBITS_N 0x9Cu
#define GAMBIT_SET 0x34u
#define GAMBIT_ACTIVE 0x7370u   /* u32 a person */
/* in a person's record, and in an enemy's, which starts the same way */
#define M_JOINED 0x0            /* bit 3 */
#define M_ENEMY 0x5             /* 1 for enemies */
#define M_MAX_HP 0x24
#define M_MAX_MP 0x28
#define M_STATUS 0x3C
#define M_AFFINITY 0x40         /* u8 weak, absorb, half, immune */
#define M_HP 0x48
#define M_MP 0x4C
#define M_GEAR 0x50             /* 5 u16 */
#define M_STATUS2 0x64
#define M_NO_MP 0x6C            /* bit 7 here or at 0x7C: has no MP */
#define M_LP 0x190
#define M_LICENCES 0x194        /* a bit each; the byte after them is the level */
#define LICENCES_N 46
#define M_LEVEL 0x1C2
#define M_JOBS 0x1C3            /* 2 u8, 0xFF none */

/* ---- what else the save holds */
#define GLOBALS 0x2165480u
#define GLOBALS_N 0x534u
#define QUESTS_A 0x2165480u     /* 32 bytes; the journal lists a quest with its bit here or in B */
#define QUESTS_B 0x21654A0u
#define MAP_ID 0x21654C4u       /* s32, negative while an area loads; MAP_TITLE on the title screen, 0 on it after playing */
#define MAP_TITLE 12
#define QUEST_STAGES 0x2165564u /* 45 u8, from quest 128 on */
#define QUEST_FIRST 128
#define FLAGS 0x2165974u        /* 64 bytes */

/* ---- explored ground */
#define SEEN_PTR 0x20927C0u     /* u64: points to SEEN */
#define SEEN 0x216C480u
#define SEEN_TABLE 0x224u       /* 32 bytes a slot */
#define SLOTS 0x181u
#define NAV_PTR 0x2ADD100u      /* u64 to "NAV", u32 count at 4, 3 bytes a map from 8: the low 12 bits are its slot */

/* ---- the game's own map: one block of memory, and the area it belongs to */
#define NAVI 0x2B45800u
#define NAVI_N 0x270u
#define NAVI_ORIGIN 0x2B45800u  /* f32 x, z */
#define NAVI_PLACE 0x2B45810u   /* f32 x, y, z, w; w is 1 */
#define NAVI_TILES 0x2B45978u   /* 32 bytes: explored since entering */
#define NAVI_ON 0x2B45A00u      /* bit 0 */
#define NAVI_SHAPE 0x2B45A50u   /* u64 to NAVI_TILES, then u16 width, height, columns, rows, bytes a row */
#define NAVI_MAP 0x2B476B8u     /* u32 */

/* ---- handles: how the game points to actors that may be gone. 5 classes of 0x288 bytes */
#define HANDLES 0x2098E10u
#define HANDLES_N 0xCA8u
#define HANDLE_CLASS 0x288u
#define STORY_ON 0x2098E20u     /* bit 0: the two below are there */
#define EXIT_PTR 0x2098E10u     /* u64, s16 at 0x7E of it */
#define SCENARIO_PTR 0x2098E58u /* u64 to u16 */

#define ACTORS 0x208E688u       /* u64, s32 count at 0x208E6A0 */
#define ACTORS_N 0x1Cu
#define ACTOR_N 0xF50u
#define A_RECORD 0x698          /* u64 to its person's or enemy's record */
#define A_TARGET 0x710          /* u32 handle of what it is about to act on */
#define TARGETS_ON 0x2089340u   /* bit 4 */

/* ---- the table of licences */
#define LICENCE_DESC 0x2EBF038u /* u64 to u16 count at 4, u16 bytes a row at 8, u32 offset at 12 */
#define TABLES 0x1F83530u       /* u64: what that offset counts from */
