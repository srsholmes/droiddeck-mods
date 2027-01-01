/* Where Dishonored keeps what the page shows: the Steam build of 17 February 2022 (1.5). Only for this build: the reader
 * compares its stamp and size before anything else, and each field below with the game's own list of fields before it is used.
 * Global addresses: the same in three independent projects (LiveSplit.Dishonored, jschneider17's notes, a symbol list), and
 * found in the code of this very file next to the offsets used here. Names and offsets of the fields: the list of classes in
 * ectrc/dismod, made from the running game. */
#pragma once
#include <stdint.h>

#define EXE_NAME "Dishonored.exe"
#define EXE_STAMP 0x620EAE07u
#define EXE_SIZE 0x01207000u
#define BUILD_NAME "Steam, February 2022"

#define NAMES_AT 0x1035674u  /* TArray of pointers to names; the text starts 0x10 in, one byte a letter */
#define ENGINE_AT 0x104721Cu /* the game's engine, from its own code */
#define PLAYER_AT 0x105F628u /* the player's pawn; 0 while nobody is being played */

/* every object */
#define OBJ_OUTER 0x24     /* what it is in; the outermost is the file it came from */
#define OBJ_NAME 0x28
#define OBJ_CLASS 0x30
/* every class and its list of fields */
#define FIELD_NEXT 0x38
#define CLASS_SUPER 0x44
#define CLASS_FIELDS 0x48
#define PROP_OFFSET 0x5C

/* F(what, class, field's name, where): checked against the game before it is used (ue.c) */
#define FIELDS(F) \
    F(ACTOR, WORLD, "WorldInfo", 0x160) \
    F(PAWN, CONTROLLER, "Controller", 0x26C) \
    F(PAWN, HEALTH, "Health", 0x344) \
    F(PAWN, HEALTH_MAX, "HealthMax", 0x348) \
    F(DPAWN, INVENTORY, "m_pInventory", 0x59C) \
    F(DPAWN, TWEAKS, "m_pPawnTweaks", 0x748) \
    F(DPAWN, ACTIVE, "m_ActivePowers", 0x788) \
    F(PLAYER, COMBAT, "m_bIsInCombat", 0x8A0) \
    F(PLAYER, POWERS, "m_pPowersComponent", 0xA38) \
    F(PLAYER, MANA, "m_Mana", 0xA60) \
    F(PLAYER, MANA_MAX, "m_ManaMax", 0xA64) \
    F(PLAYER, KEYRING, "m_pKeyRing", 0xA90) \
    F(PLAYER, CHARM_SLOTS, "m_WhaleBoneCharmSlots", 0xB10) \
    F(PLAYER, CHARMS, "m_WhaleBoneCharms", 0xB38) \
    F(PLAYER, UPGRADES, "m_Upgrades", 0xB50) \
    F(PLAYER, STATS, "m_MissionStatValues", 0xB7C) \
    F(WORLDINFO, WORLD_LEVELS, "StreamingLevels", 0x314) \
    F(WORLDINFO, WORLD_GAME, "Game", 0x410) \
    F(WORLDINFO, WORLD_MAP, "MyMapInfo", 0x4A8) \
    F(STREAMING, STREAMING_NAME, "PackageName", 0x38) \
    F(STREAMING, STREAMING_LEVEL, "LoadedLevel", 0x40) \
    F(MAPINFO, MAP_CHAPTERS, "m_pChapters", 0xAC) \
    F(CHAPTERS, CHAPTER_LIST, "m_ChapterList", 0x8C) \
    F(CHAPTERINFO, CHAPTER_TITLE, "m_ChapterTitle", 0x8C) \
    F(ENGINE, ENGINE_MAPS, "m_MapConfig", 0x7D8) \
    F(GAMEINFO, MISSION, "m_CurrentMissionNum", 0x448) \
    F(GAMEINFO, CHAPTER, "m_CurrentChapterTag", 0x44C) \
    F(GAMEINFO, MISSION_IMAGES, "m_MissionImages", 0x13E4) \
    F(GAMEINFO, MISSION_NAMES, "m_MissionNames", 0x14E0) \
    F(CONTROL, OBJECTIVES, "m_pObjectivesComponent", 0x6F8) \
    F(GOALS, GOAL_LIST, "m_Objectives", 0x54) \
    F(GOAL, GOAL_TEXT, "m_Description", 0x38) \
    F(GOAL, GOAL_STATE, "m_ObjectiveState", 0x45) \
    F(GOAL, GOAL_OPTIONAL, "m_bOptional", 0x48) \
    F(GOAL, GOAL_HIDDEN, "m_bIsHidden", 0x48) \
    F(GOAL, GOAL_CHAPTERS, "m_ChaptersShownIn", 0x4C) \
    F(GOAL, GOAL_TASKS, "m_Tasks", 0x58) \
    F(TASK, TASK_TEXT, "m_Description", 0x38) \
    F(TASK, TASK_STATUS, "m_Status", 0x44) \
    F(TASK, TASK_STATE, "m_TaskState", 0x5D) \
    F(TASK, TASK_OPTIONAL, "m_bOptional", 0x60) \
    F(TASK, TASK_HIDDEN, "m_bHidden", 0x60) \
    F(BAG, BAG_AMMO, "m_AmmoInfo", 0xBC) \
    F(BAG, BAG_THINGS, "m_AbstractItem", 0xC8) \
    F(BAG, BAG_ELIXIRS, "m_ElixirCounts", 0xD4) \
    F(THING, THING_NAME, "m_ItemName", 0x38) \
    F(THING, THING_TEXT, "m_Description", 0x50) \
    F(THING, THING_KIND, "m_JournalDisplaySection", 0x60) \
    F(THING, THING_ICON, "m_JournalIconName", 0x64) \
    F(CORVO, CORVO_MONEY, "m_pMoneyItem", 0x1E0) \
    F(CORVO, CORVO_RUNE, "m_pRuneItem", 0x1E4) \
    F(CORVO, CORVO_HEALTH_ELIXIRS, "m_nMaxHealthElixir", 0x1FC) \
    F(CORVO, CORVO_MANA_ELIXIRS, "m_nMaxManaElixir", 0x204) \
    F(CORVO, CORVO_CHARMS, "m_pCharmListTweaks", 0x714) \
    F(CHARMLIST, CHARMLIST_USUAL, "m_Charms", 0x8C) \
    F(CHARMLIST, CHARMLIST_SPECIAL, "m_ScriptedCharms", 0x98) \
    F(UPGRADE, UPGRADE_NAME, "m_Name", 0xB8) \
    F(UPGRADE, UPGRADE_TEXT, "m_Description", 0xC4) \
    F(UPGRADE, UPGRADE_KIND, "m_JournalDisplaySection", 0xD0) \
    F(UPGRADE, UPGRADE_ICON, "m_JournalIconName", 0xD4) \
    F(KEYS, KEYS_LIST, "m_Keys", 0x38) \
    F(KEY, KEY_TEXT, "m_Description", 0xDC) \
    F(PASSIVE, PASSIVE_LIST, "m_Powers", 0x54) \
    F(POWER, POWER_KIND, "m_eUISelection", 0x74) \
    F(POWER, POWER_LEVEL, "m_CurrentLevel", 0x88) \
    F(POWER, POWER_TWEAKS, "m_pPowerTweaks", 0x8C) \
    F(COST, COST_MANA, "m_ManaCost", 0x8C) \
    F(COST, COST_RUNES, "m_RuneCosts", 0x90)

enum { ACTOR, PAWN, DPAWN, PLAYER, WORLDINFO, GAMEINFO, CONTROL, GOALS, GOAL, TASK, BAG, THING, CORVO, CHARMLIST, UPGRADE, KEYS, KEY, PASSIVE, POWER, COST, STREAMING, PERSISTENT, MAPINFO, CHAPTERS, CHAPTERINFO, ENGINE, NCLASSES };
#define CLASS_NAMES { "Actor", "Pawn", "DishonoredPawn", "DishonoredPlayerPawn", "WorldInfo", "DishonoredGameInfo", "DishonoredPlayerController", \
    "DishonoredObjectivesComponent", "DishonoredObjective", "DishonoredTask_Base", "DishonoredInventory", "DisAbstractItem", "DisTweaks_PlayerPawn", \
    "DisTweaks_WhaleBoneCharmList", "DisTweaks_Upgrade", "DisKeyRing", "DisTweaks_Key", "DishonoredPowersComponent", "DishonoredActivePowerComponent", "DisTweaks_ActivePowerBase", \
    "LevelStreaming", "LevelStreamingPersistent", "DishonoredMapInfo", "DisTweaks_ChapterInfoList", \
    "DisTweaks_ChapterInfo", "DishonoredEngine" }

#define F(class, id, name, at) id##_AT = at,
enum { FIELDS(F) PLAYER_N = 0xB88 };
#undef F

/* Inside the lists. These have no names to check; the game's own code steps through them the same way. */
#define TASK_OPTIONAL_BIT 2u
#define TASK_HIDDEN_BIT 8u
#define GOAL_OPTIONAL_BIT 2u
#define GOAL_HIDDEN_BIT 0x10u
#define COMBAT_BIT 8u
#define MISSIONS 21
#define LEVEL_ACTORS_AT 0x38 /* of a level: its actors, the first is its world */
#define CHAPTER_N 12        /* name, what is known of it at 8 */
#define MAP_N 0x38          /* name; its picture in the journal at 0x18, the middle of "MissionsScreen_..._Large" */
#define AMMO_N 8            /* count, capacity */
#define CARRIED_N 12        /* thing, how many, hidden in bit 0 */
#define PASSIVE_N 0x1C      /* name, kind at 8, levels at 0xC, level at 0x18: -1 not owned, 1 or 2 */
#define PASSIVE_LEVEL_N 16  /* its cost in runes first; entry 0 stands for not owned */
#define OWN_CHARM_N 8       /* level from 0 in a byte, which charm at 4 */
#define SPECIAL_CHARM 10000000u /* from here on it counts in the second list */
#define CHARM_N 0x14        /* attribute, levels at 8 */
#define CHARM_LEVEL_N 0x1C  /* name, text at 0xC, value */
#define KEY_N 0x1C          /* name, tweaks at 0xC, name in the player's language at 0x10 */
#define STAT_N 12           /* which, value as float at 4, the most there is at 8 */
