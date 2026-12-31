/* What is read of BioShock Remastered, by the names its own scripts give it. Where a field lies is not written down here: ue.c
 * looks it up in the lists of classes and fields the running game has in memory, and compares what kind of field it is.
 * Fixed are only the build, three global addresses and the shape of the engine's own objects, each found in the code of the
 * very file named below (its class sizes also agree with the scripts). The first three were found with the byte patterns
 * of the bioshock-multiplayer project (MIT, see NOTICES.md). */
#pragma once
#include <stdint.h>

#define EXE_NAME "BioshockHD.exe"
#define EXE_STAMP 0x6B1C5B22u
#define EXE_SIZE 0x01B94000u
#define BUILD_NAME "Steam, December 2026"

#define ENGINE_AT 0x1885DE4u /* the game's engine; 0 before it is made */
#define HASH_AT 0x1879880u   /* 4096 chains of all objects, by their name: its word and number, one xor the other */
#define HASH_N 4096
#define NAMES_AT 0x1897F14u  /* list of pointers to names; the text starts 0x10 in, two bytes a letter */

#define ENGINE_CLIENT 0x4C
#define CLIENT_VIEWS 0x44    /* list of views; the first is the window */
#define VIEW_PLAYER 0x48     /* the controller of whoever looks through it */

/* every object */
#define OBJ_CHAIN 0xC        /* the next in the same chain of HASH_AT */
#define OBJ_OUTER 0x1C       /* what it is in; the outermost is the file it came from */
#define OBJ_NAME 0x28
#define OBJ_CLASS 0x30
#define OBJ_N 0x34
/* every class and its list of fields */
#define CLASS_SUPER 0x40
#define FIELD_NEXT 0x44
#define FIELD_SIZE 0x50      /* bytes of one, for a list or a row */
#define CLASS_FIELDS 0x5C
#define FIELD_AT 0x74
#define FIELD_INNER 0x9C     /* the bit of a switch; what a list holds */
#define FIELD_N 0xA0
#define CLASS_DEFAULTS 0x54C /* the values things of this class start with, laid out like the thing itself */

/* F(class, field, its name in the scripts, kind). A LIST has the size of its rows after it. */
#define FIELDS(F) \
    F(CONTROL, CONTROL_PAWN, "Pawn", OBJECT, 0) \
    F(ACTOR, LEVEL, "Level", OBJECT, 0) \
    F(ACTOR, REGION, "Region", STRUCT, 0) \
    F(PAWN, HEALTH, "Health", FLOAT, 0) \
    F(SPAWN, HEALTH_MAX, "MaxHealth", FLOAT, 0) \
    F(SPAWN, HOLDABLES, "Holdables", LIST, 4) \
    F(SPAWN, HELD, "ActiveHoldable", OBJECT, 0) \
    F(PLAYER, DOLLARS, "Credits", INT, 0) \
    F(PLAYER, ADAM, "ADAM", INT, 0) \
    F(PLAYER, EVE, "BioAmmo", FLOAT, 0) \
    F(PLAYER, EVE_MAX, "MaxBioAmmo", FLOAT, 0) \
    F(PLAYER, GENES, "PlasmidManager", OBJECT, 0) \
    F(PLAYER, BAGS, "InventoryManager", OBJECT, 0) \
    F(PLAYER, GOALS, "QuestManager", OBJECT, 0) \
    F(PLAYER, JOURNAL, "JournalEntries", LIST, 8) \
    F(LEVELINFO, LEVEL_TITLE, "Title", TEXT, 0) \
    F(LEVELINFO, LEVEL_NAME, "LabelFictionalMapName", TEXT, 0) \
    F(LEVELINFO, LEVEL_TIME, "TimeSeconds", FLOAT, 0) \
    F(LEVELINFO, ROOMS, "MapUIRegions", LIST, 0x18) \
    F(LEVELINFO, AREAS, "MapHUDRegions", LIST, 0x14) \
    F(ZONE, ZONE_ROOM, "MapUIRegion", NAME, 0) \
    F(QUESTS, QUESTS_TOP, "TopLevelQuests", LIST, 4) \
    F(QUESTS, QUESTS_ACTIVE, "ActiveQuest", OBJECT, 0) \
    F(QUEST, QUEST_NAME, "FriendlyName", TEXT, 0) \
    F(QUEST, QUEST_TEXT, "Description", TEXT, 0) \
    F(QUEST, QUEST_ROOM, "MapUIRegion", NAME, 0) \
    F(QUEST, QUEST_LEVELS, "ReleventLevelLabel", LIST, 8) \
    F(QUEST, QUEST_OF, "NumberOfObjectivesToComplete", INT, 0) \
    F(QUEST, QUEST_DONE, "NumberOfObjectivesCompleted", INT, 0) \
    F(QUEST, QUEST_HINTS, "QuestHints", LIST, 0x14) \
    F(QUEST, QUEST_HINT, "CurrentHintName", NAME, 0) \
    F(QUEST, QUEST_OVER, "Completed", BIT, 0) \
    F(QUEST, QUEST_HIDDEN, "Hidden", BIT, 0) \
    F(QUEST, QUEST_PARTS, "Children", LIST, 4) \
    F(BAGMAN, BAG, "ItemInventory", OBJECT, 0) \
    F(BAGCLASS, SLOTS, "ItemSlots", OBJECT, 0) \
    F(STACK, STACK_OF, "ItemClass", CLASS, 0) \
    F(STACK, STACK_COUNT, "StackSize", INT, 0) \
    F(ITEM, ITEM_NAME, "FriendlyName", TEXT, 0) \
    F(ITEM, ITEM_TEXT, "Description", TEXT, 0) \
    F(WEAPON, WEAPON_NAME, "FriendlyName", TEXT, 0) \
    F(WEAPON, WEAPON_AMMO, "AvailableAmmoTypes", LIST, 4) \
    F(WEAPON, WEAPON_IN, "CurrentAmmoSelection", CLASS, 0) \
    F(WEAPON, WEAPON_USES, "UsesAmmunition", BIT, 0) \
    F(WEAPON, WEAPON_ROUNDS, "RoundsRemaining", INT, 0) \
    F(GENEMAN, OWNED, "AvailablePlasmids", LIST, 8) \
    F(GENEMAN, TRACKS, "Tracks", OBJECT, 0) \
    F(TRACK, TRACK_SLOTS, "UnlockedSlots", INT, 0) \
    F(TRACK, TRACK_WORN, "Plasmids", NAME, 0) \
    F(GENE, GENE_TRACK, "Track", BYTE, 0) \
    F(GENE, GENE_BEFORE, "PlasmidPrerequisite", CLASS, 0) \
    F(GENE, GENE_EFFECT, "CurrentEffectString", TEXT, 0) \
    F(LOG, LOG_TEXT, "Entry", LIST, 12) \
    F(LOG, LOG_PLACE, "RelevantLevel", TEXT, 0) \
    F(LOG, LOG_KIND, "LogType", NAME, 0) \
    F(LOG, LOG_FACE, "Creator", NAME, 0) \
    F(LOG, LOG_WHO, "CreatorFriendlyName", TEXT, 0) \
    F(LOG, LOG_DATE, "CreatedDate", TEXT, 0)

enum { CONTROL, ACTOR, PAWN, SPAWN, PLAYER, LEVELINFO, ZONE, QUESTS, QUEST, BAGMAN, BAGCLASS, STACK, ITEM, WEAPON, GENEMAN, TRACK, GENE, LOG, NCLASSES };
#define CLASS_NAMES { "Controller", "Actor", "Pawn", "ShockPawn", "ShockPlayer", "LevelInfo", "ZoneInfo", "QuestManager", "Quest", \
    "InventoryManager", "Inventory", "ItemStack", "Item", "Weapon", "PlasmidManager", "PlasmidTrack", "Plasmid", "QuestLog" }

#define F(class, id, name, kind, row) id,
enum { FIELDS(F) NFIELDS };
#undef F

/* Rows of lists; the sizes above make sure of their shape. */
#define ROOM_AREA 8          /* a room: its name, its area's name, bit 0: shown on the game's map, time of the last visit or 0 */
#define ROOM_TIME 0x14
#define AREA_TEXT 8          /* an area: its name, its text */
#define HINT_TEXT 8          /* a hint: its name, its text */
#define NTRACKS 5            /* the first is "none" */
#define TRACK_MOST 6
#define SLOTS_MOST 120
