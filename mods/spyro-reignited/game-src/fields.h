/* Everything that is known about the game's memory, in one place. Spyro Reignited Trilogy runs on Unreal Engine 4.19, where
 * every object knows its class and every class lists its fields with names and places. So only the world's place in the
 * program is a number here; the rest is looked up by name in the running game.
 *
 * Where this comes from (read, no code copied):
 *   TheUnknownMurda's Better Presence (MIT): layouts, field names and the save, measured on the Xbox build
 *   three LiveSplit scripts for the Steam build: its size, the world's place, and that the game state lies at +0xF8 in it
 *   THarrisonDev's Archipelago client, tried on the Steam build: nine saves, game * 3 + slot, and slot.index
 * Checked on the Steam build on 1 January 2027 (stamp 5CE389A2): the levels of three saves as the game's own guidebook has them. */
#pragma once

#define GAME_EXE "Spyro-Win64-Shipping.exe"
#define BUILD_NAME "the Steam version"
/* SizeOfImage of the Steam build. Its stamp is not known yet and goes into the log; whoever reads it there first may pin it. */
#ifndef EXE_SIZE
#define EXE_SIZE 0x3A38000u
#endif
#ifndef WORLD_AT
#define WORLD_AT 0x3415F30u /* UWorld *GWorld */
#endif

/* UObject */
#define O_CLASS 0x10
#define O_NAME 0x18
#define O_N 0x20
/* UField, UStruct, UProperty */
#define F_NEXT 0x28
#define S_SUPER 0x30
#define S_CHILDREN 0x38
#define P_OFFSET 0x44
#define F_N 0x48
/* the table of names: 128 pointers to pieces of 16384 pointers to entries, then how many names and pieces there are */
#define NAMES_PER_PIECE 16384
#define NAME_PIECES 128
#define NAMES_TAIL (NAME_PIECES * 8)
#define NAME_TEXT 0x10 /* in an entry; bit 0 of its first number: two bytes a letter */

/* fields that are looked up by name */
#define WORLD_CLASS "World"
#define F_GAME_STATE "GameState"
#define F_STATE "theCurrentGameState"
#define F_LEVEL "current level"
#define F_SAVER "FalconGameSaveComponent"
#define F_SAVE "_falconSaveGame"
#define F_SECTIONS "saveDataMapArray"
#define F_FLOATS "globalFloatMap"
#define K_SLOT "slot.index"
#define K_GAME "game.index"

/* EFalconGameState */
enum { G_MENU, G_LOAD_DIRECT, G_LOAD_PORTAL, G_PLAY, G_PAUSED, G_CUTSCENE, G_RESPAWN, G_UNLOAD, G_STATES };

/* A TMap: elements, which of them are used (16 bytes here, or elsewhere when there are more than 128), how many bits */
#define MAP_BITS 0x10
#define MAP_MORE 0x20
#define MAP_N 0x30
/* globalFloatMap: text to number */
#define FLOAT_N 0x20
#define FLOAT_VALUE 0x10
/* saveDataMapArray: nine sections, each a map from a level's path (or "Global") to what was done there */
#define SECTIONS 9
#define SLOTS 3
#define SECTION_N 0x50
#define LEVEL_N 0x108
#define LEVEL_OBJECTS 0x10 /* map: object's name to a list of items */
#define LEVEL_GEMS 0x60    /* map: colour to a list with one number for each gem found */
#define OBJECT_N 0x28
#define OBJECT_ITEMS 0x10
#define GEM_N 0x20
#define GEM_COUNT 0x10
#define ITEM_N 0x18 /* u8 kind, u8 collected, then at 8 a list of parameters */
#define ITEM_PARAMS 0x08
#define PARAM_N 0x18 /* text, then at 16 a number */
#define PARAM_VALUE 0x10

/* EInventoryType */
enum {
    BLUE = 2, RED, GREEN, YELLOW, PURPLE, S2_RED, S2_GREEN, S2_PURPLE, S2_YELLOW, S2_MAGENTA, S1_PRIZE, S2_PRIZE,
    EGG = 15, DRAGON = 16, LIFE = 18, ORB = 23, TALISMAN = 28, S3_EGG = 29, FLIGHT_RESULT = 35, SKILL_POINT = 36, S3_BONUS_EGG = 50,
};
