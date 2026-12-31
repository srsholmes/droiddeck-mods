/* Where BioShock 2 Remastered keeps what the page shows: the Steam build of 11 December 2026. Only for this build: the
 * reader compares its stamp and size before anything else, and each field below with the game's own list of fields before
 * it is used. Global addresses, the way from the engine to the player and the parts of every object and class: from the code
 * of this very file. Names and places of the fields: worked out from the game's own script packages. */
#pragma once
#include <stdint.h>

#define EXE_NAME "Bioshock2HD.exe"
#define EXE_STAMP 0x6B1C6936u
#define EXE_SIZE 0x02663000u
#define BUILD_NAME "Steam, December 2026"

#define NAMES_AT 0x2070CD8u  /* TArray of pointers to names; the text starts 0x10 in, two bytes a letter */
#define HASH_AT 0x2062B88u  /* 4096 chains of all objects, by their name: its word and number, one xor the other */
#define HASH_N 4096
#define ENGINE_AT 0x20730F0u /* the game's engine */
/* From there to the player. These four are not in the game's lists; the game's own loop over its windows reads them. */
#define ENGINE_CLIENT 0x4C
#define CLIENT_WINDOWS 0x44  /* list */
#define WINDOW_CONTROLLER 0x48

/* every object */
#define OBJ_CHAIN 0xC        /* the next in the same chain of HASH_AT */
#define OBJ_OUTER 0x1C       /* what it is in; the outermost is the file it came from */
#define OBJ_NAME 0x28        /* which, and a number: 0 for none, else the number written after it and one more */
#define OBJ_CLASS 0x30
/* every class and its list of fields */
#define CLASS_SUPER 0x40
#define FIELD_NEXT 0x44
#define CLASS_FIELDS 0x5C
#define PROP_OFFSET 0x74
#define CLASS_DEFAULTS 0x548 /* the values a new object of the class starts with, and how many bytes they are */

/* F(class, what, field's name, where): checked against the game before it is used (ue.c) */
#define FIELDS(F) \
    F(ACTOR, LEVEL, "Level", 0x10C) \
    F(CONTROL, CONTROL_PAWN, "Pawn", 0x478) \
    F(PAWN, HEALTH, "Health", 0x5DC) \
    F(SPAWN, HANDS_OF, "Hands", 0x6CC) \
    F(SPAWN, HOLDABLES, "Holdables", 0x70C) \
    F(SPAWN, HEALTH_MAX, "MaxHealth", 0x71C) \
    F(PLAYER, PLASMIDS_OF, "PlasmidManager", 0x9EC) \
    F(PLAYER, STOCK_OF, "InventoryManager", 0x9F0) \
    F(PLAYER, QUESTS_OF, "QuestManager", 0x9F4) \
    F(PLAYER, ROOM, "MapUIRegion", 0xA18) \
    F(PLAYER, DOLLARS, "Credits", 0xCB4) \
    F(PLAYER, ADAM, "ADAM", 0xCBC) \
    F(PLAYER, EVE, "BioAmmo", 0xCC0) \
    F(PLAYER, EVE_MAX, "MaxBioAmmo", 0xCC4) \
    F(LEVELINFO, LEVEL_TIME, "TimeSeconds", 0x568) \
    F(LEVELINFO, LEVEL_ROOMS, "MapUIRegions", 0x7EC) \
    F(LEVELINFO, LEVEL_TITLE, "LabelFictionalMapName", 0x814) \
    F(HANDS, HELD, "CurrentHoldable", 0x4B4) \
    F(WEAPON, WEAPON_NAME, "FriendlyName", 0x4E8) \
    F(WEAPON, WEAPON_KINDS, "AvailableAmmoTypes", 0x4F4) \
    F(WEAPON, WEAPON_KIND, "CurrentAmmoSelection", 0x508) \
    F(WEAPON, WEAPON_NEEDS, "UsesAmmunition", 0x50C) \
    F(WEAPON, WEAPON_LOADED, "RoundsRemaining", 0x510) \
    F(WEAPON, WEAPON_STATS, "UpgradeStats", 0x63C) \
    F(PWEAPON, WEAPON_SLOT, "UIRadialSlot", 0xB90) \
    F(STAT, STAT_NAME, "FriendlyName", 0x58) \
    F(STAT, STAT_TEXTS, "Description", 0x64) \
    F(STAT, STAT_POINTS, "PointsAllocated", 0x70) \
    F(STOCK, STOCK_BAG, "ItemInventory", 0x44) \
    F(BAG, BAG_SLOTS, "ItemSlots", 0x44) \
    F(STACK, STACK_CLASS, "ItemClass", 0x50) \
    F(STACK, STACK_N, "StackSize", 0x54) \
    F(ITEM, ITEM_TEXT, "Description", 0x44) \
    F(ITEM, ITEM_NAME, "FriendlyName", 0x50) \
    F(PLASMIDS, OWNED, "AvailablePlasmids", 0x60) \
    F(PLASMIDS, TRACKS, "Tracks", 0x70) \
    F(TRACK, TRACK_WORN, "Plasmids", 0x44) \
    F(TRACK, TRACK_OPEN, "UnlockedSlots", 0x50) \
    F(PLASMID, PLASMID_TRACK, "Track", 0x98) \
    F(PLASMID, PLASMID_EFFECT, "CurrentEffectString", 0x9C) \
    F(QUESTS, QUEST_LIST, "TopLevelQuests", 0x68) \
    F(QUESTS, QUEST_NOW, "ActiveQuest", 0x74) \
    F(QUEST, QUEST_NAME, "FriendlyName", 0x4C) \
    F(QUEST, QUEST_TEXT, "Description", 0x58) \
    F(QUEST, QUEST_OF, "NumberOfObjectivesToComplete", 0xE8) \
    F(QUEST, QUEST_N, "NumberOfObjectivesCompleted", 0xEC) \
    F(QUEST, QUEST_HINTS, "QuestHints", 0xF4) \
    F(QUEST, QUEST_HINT, "CurrentHintName", 0x100) \
    F(QUEST, QUEST_DONE, "Completed", 0x10C) \
    F(QUEST, QUEST_HIDDEN, "Hidden", 0x114) \
    F(QUEST, QUEST_PARTS, "Children", 0x11C) \
    F(QUEST, QUEST_REPLACED, "ReplacedBy", 0x128)

enum { ACTOR, CONTROL, PAWN, SPAWN, PLAYER, LEVELINFO, HANDS, WEAPON, PWEAPON, STAT, STOCK, BAG, STACK, ITEM, KIT, HYPO, PLASMIDS, TRACK, PLASMID, QUESTS, QUEST, NCLASSES };
#define CLASS_NAMES { "Actor", "Controller", "Pawn", "ShockPawn", "ShockPlayer", "LevelInfo", "Hands", "Weapon", "PlayerWeapon", \
    "UpgradeableWeaponStat", "InventoryManager", "Inventory", "ItemStack", "Item", "MedHypoBase", "BioAmmoHypoBase", \
    "PlasmidManager", "PlasmidTrack", "Plasmid", "QuestManager", "Quest" }

#define F(class, id, name, at) id##_AT = at,
enum { FIELDS(F) PLAYER_N = 0xCC8 };
#undef F

/* Bits, and what is inside the lists. These have no names to check. */
#define WEAPON_NEEDS_BIT 1u
#define QUEST_DONE_BIT 2u
#define QUEST_HIDDEN_BIT 1u
#define ROOM_N 0x1C         /* name, name on the screen at 8, shown at 0x10, floor at 0x14, last visited at 0x18: the game's own map reads them so */
#define ROOM_FLOOR 0x14
#define ROOM_VISITED 0x18   /* the level's time as a float, 0 for never */
#define HINT_N 0x14         /* name, text at 8 */
#define SLOTS 120
