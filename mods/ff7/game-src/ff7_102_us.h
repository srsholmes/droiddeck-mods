// Where FINAL FANTASY VII 1.02 US keeps its state. Copyright (C) 2026 Simon Holmes. GPL-3.0-or-later.
// Sources: FFNx (src/ff7.h, src/ff7_data.h, src/externals_102_us.h) and ff7-recomp-android (src/ffnx_port), both GPL-3.0.
// Every address below was followed through the exe's own code on the Mac, the way FFNx does it.
#pragma once
#include <stdint.h>

#define EXE_BASE 0x400000u
#define EXE_END 0xF6E000u   // end of .rsrc; .data ends at 0xF51000
#define EXE_ENTRY 0x40B6E0u

#define A_MODE 0xCBF9DCu         // u16, FFNx ff7_game_modes
#define A_FIELD_ID 0xCC15D0u     // u16
#define A_FIELD_FILE 0xCFF594u   // pointer to the unpacked field file
#define A_MODELS 0xCC0B60u       // pointer to the field models, MODEL_SIZE each
#define A_MODEL_COUNT 0xCFF73Eu  // u16
#define A_PLAYER_MODEL 0xCC162Cu // u16
#define A_CONTROL_TAKEN 0xCC040Cu // u8, not 0 while a scene plays
#define A_LINES 0xCC1F70u        // the field's lines, 0x18 each, switch at +0x0C
#define A_LINE_COUNT 0xCC088Cu   // u16
#define A_ENTITY_LINE 0xCBF600u  // u8 per entity: its line
#define A_SAVEMAP 0xDBFD38u
#define A_BATTLE 0x9AB0A0u       // FFNx battle_ai_context; actors at +0x3C, 0x68 each
#define A_BATTLE_SHOWN 0x9A8B14u // 0x44 per actor: turn bar u16 at 0, shown HP u16 at +0x38
#define A_LIMIT_READY 0x9A889Eu  // u16, 1 << slot while the Limit can be used: set by 0x4375CE, cleared by 0x43471B, tested by the menu at 0x6DD617
#define A_ENEMY_TYPES 0x9A8E9Cu  // three scene.bin enemy records
#define A_KERNEL_TABLE 0x7BA070u // nine pointers to kernel sections 1 to 9
#define A_TEXT_ADD 0x419379u     // the game's own function that puts away a section of kernel2.bin; FFNx replaces it with its own
#define A_TEXT_COUNT 0x9A8124u   // u32, how many sections that function has put away; stays 0 with FFNx
#define A_TEXT_OFFSETS 0x9A7FC8u // u16 per section, from A_TEXT
#define A_TEXT 0x9A13C8u         // the sections themselves, TEXT_SIZE in all
#define A_WINDOW_COLOURS 0x91EFC8u // four b,g,r,a: upper left, lower left, upper right, lower right

#define TEXT_SIZE 0x6C00u
#define TEXT_SECTIONS 18u
#define SAVEMAP_SIZE 0x10F4
#define VARS_AT 0xBA4
#define VARS_SIZE 1280
#define MODEL_SIZE 0x88
#define BATTLE_SIZE (0x3C + 10 * 0x68)
#define SHOWN_SIZE (10 * 0x44)
#define ENEMY_SIZE 0xB8

enum { MODE_FIELD = 1, MODE_BATTLE = 2, MODE_WORLD = 3, MODE_MENU = 5, MODE_BATTLE_MENU = 17, MODE_EXIT = 19, MODE_MAIN_MENU = 20, MODE_INTRO = 22, MODE_SWIRL = 23, MODE_ENDING = 25, MODE_GAMEOVER = 26, MODE_CREDITS = 27 };

// The game's code itself names these addresses. If the exe is another build, or a mod moved things, they do not match.
static const struct { uint32_t at, value; } BUILD_CHECKS[] = {
    {0x409172, A_MODE},        {0x6307E6, A_FIELD_FILE},  {0x634723, A_PLAYER_MODEL}, {0x6342EB, A_MODEL_COUNT},
    {0x4080B5, A_FIELD_ID},    {0x618A46, A_MODELS},      {0x41CD11, A_BATTLE},       {0x4197FB, A_ENEMY_TYPES},
    {0x4324A0, A_BATTLE_SHOWN}, {0x614185, A_CONTROL_TAKEN},
};
#define BUILD_CHECK_COUNT 10
#define BUILD_CHECK_NEEDED 8 // mods and FFNx rewrite code, so one or two may differ
