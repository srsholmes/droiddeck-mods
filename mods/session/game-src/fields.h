/* Everything that is known about Session's memory, in one table. The fields are found by their names in the game's own lists of
 * fields, so a new build may move them. The FIXED ones are in no list: each is checked by what it must point at.
 * Learned from the sources named in NOTICES.md, and checked against the field lists in the exe of September 2026. */
#pragma once

#define EXE_NAME "SessionGame-Win64-Shipping.exe"
#define STARTER_NAME "SessionGame.exe"
#define BUILD_STAMP 0x6A9AD60Eu /* Steam build 25126913, linked on 4 September 2026 */
#define BUILD_SIZE 0x5457000u
#define BUILD_NAME "Steam, September 2026"

/* Kinds of fields, by the class of the property */
enum { OBJECT, LIST, STRUCT, BYTE, BIT, NAMED, WHOLE, WORDS, CURVE, BOUNDS, NEEDS, NKINDS };
#define KIND_NAMES { { "ObjectProperty", NULL }, { "ArrayProperty", NULL }, { "StructProperty", NULL }, { "ByteProperty", "EnumProperty" }, { "BoolProperty", NULL }, { "NameProperty", NULL }, { "IntProperty", "UInt32Property" }, { "TextProperty", NULL }, { "StructProperty", NULL }, { "StructProperty", NULL }, { "StructProperty", NULL } }
#define KIND_SIZES { 8, 16, 12, 1, 1, 8, 4, 24, 0x70, 28, 56 }

/* Classes by the names the game gives them; a thing may be of a class that comes from one of these.
 * From WORLD on they are for what a level holds (things.c), from PIECE on for its shapes, from HOME on for the missions and the
 * challenges (work.c): a field that is missing there stops only that part. STEP is no class but a row of QUEST_STEPS.
 * PATRON and DEMAND are only for the missions that somebody has to give. */
enum { INSTANCE, LOCAL, CONTROL, CHARACTER, ACTOR, SCENE, MOVER, WALKER, WORLD, LEVEL, PLACED, SPLINE, GRIND, EVENT, STOP, GIVER, PIECE, MANY, SHAPE, JOINT, HOME, QUESTS, CHALLENGES, QUEST_DEF, CHALLENGE_DEF, STEP, PATRON, DEMAND, NCLASSES };
#define CLASS_NAMES { \
    "GameInstance", "Player", "Controller", "Character", "Actor", "SceneComponent", "MovementComponent", "CharacterMovementComponent", \
    "World", "Level", "Actor", "SplineComponent", "GrindSplineComponent", "SkateEventLocationTriggerBox", "PlayerStart", "QuestGiver", \
    "StaticMeshComponent", "InstancedStaticMeshComponent", "StaticMesh", "SceneComponent", \
    "SessionGameInstance", "QuestManager", "ChallengeManager", "QuestDefinition", "ChallengeDefinitionBase", "QuestStepDefinition", \
    "QuestGiver", "QuestDefinition" }

/* F(class, id, name, kind) */
#define FIELDS(F) \
    F(INSTANCE, PLAYERS, "LocalPlayers", LIST) \
    F(LOCAL, CONTROLLER, "PlayerController", OBJECT) \
    F(CONTROL, PAWN, "Pawn", OBJECT) \
    F(CHARACTER, MOVEMENT, "CharacterMovement", OBJECT) \
    F(ACTOR, ROOT, "RootComponent", OBJECT) \
    F(SCENE, LOCATION, "RelativeLocation", STRUCT) \
    F(MOVER, VELOCITY, "Velocity", STRUCT) \
    F(WALKER, MODE, "MovementMode", BYTE) \
    F(WALKER, CUSTOM, "CustomMovementMode", BYTE) \
    F(WORLD, LEVELS, "Levels", LIST) \
    F(LEVEL, LEVEL_WORLD, "OwningWorld", OBJECT) \
    F(PLACED, PLACED_ROOT, "RootComponent", OBJECT) \
    F(PLACED, ADDED, "InstanceComponents", LIST) \
    F(PLACED, BUILT, "BlueprintCreatedComponents", LIST) \
    F(SPLINE, CURVES, "SplineCurves", CURVE) \
    F(GRIND, CAN_GRIND, "_canGrind", BIT) \
    F(GRIND, GRIND_TYPE, "_grindType", BYTE) \
    F(EVENT, EVENT_TYPE, "_locationType", BYTE) \
    F(EVENT, EVENT_ID, "_locationName", NAMED) \
    F(STOP, STOP_TAG, "PlayerStartTag", NAMED) \
    F(GIVER, GIVER_ID, "_uniqueName", NAMED) \
    F(JOINT, JOINT_CHILDREN, "AttachChildren", LIST) \
    F(JOINT, JOINT_SHOWN, "bVisible", BIT) \
    F(JOINT, JOINT_HIDDEN, "bHiddenInGame", BIT) \
    F(PIECE, PIECE_SHAPE, "StaticMesh", OBJECT) \
    F(MANY, ROWS, "PerInstanceSMData", LIST) \
    F(SHAPE, SHAPE_BOUNDS, "ExtendedBounds", BOUNDS) \
    F(HOME, HOME_PROFILE, "_playerProfile", OBJECT) \
    F(QUESTS, QUEST_LIST, "_availableQuests", LIST) \
    F(CHALLENGES, CHALLENGE_LIST, "_availableChallenges", LIST) \
    F(QUEST_DEF, QUEST_NAME, "_displayName", WORDS) \
    F(QUEST_DEF, QUEST_ABOUT, "_displayDescription", WORDS) \
    F(QUEST_DEF, QUEST_LEVEL, "_questMapName", NAMED) \
    F(QUEST_DEF, QUEST_STEPS, "_questSteps", LIST) \
    F(CHALLENGE_DEF, SCOPE, "_challengeScope", WHOLE) \
    F(CHALLENGE_DEF, CHALLENGE_LEVEL, "_mapName", NAMED) \
    F(CHALLENGE_DEF, PLACES, "_locationList", LIST) \
    F(CHALLENGE_DEF, CHALLENGE_NAME, "_displayName", WORDS) \
    F(CHALLENGE_DEF, CHALLENGE_SHORT, "_displayDescriptionShort", WORDS) \
    F(CHALLENGE_DEF, CHALLENGE_TRACK, "_displayTrackingDescription", WORDS) \
    F(STEP, STEP_ABOUT, "_displayDescription", WORDS) \
    F(STEP, STEP_LEVEL, "_stepMapName", NAMED) \
    F(STEP, STEP_CHALLENGE, "_stepChallenge", OBJECT) \
    F(STEP, STEP_GIVER, "_stepTalkToQuestGiverUniqueName", NAMED) \
    F(STEP, STEP_NODE, "_destinationNodeName", NAMED) \
    F(PATRON, GIVER_QUESTS, "_quests", LIST) \
    F(DEMAND, QUEST_NEEDS, "_questPrerequisites", NEEDS)
#define F_ID(cls, id, name, kind) id,
enum { FIELDS(F_ID) NFIELDS };

/* FIXED: in no list */
#define MAPS_AT 0x388         /* game instance: the list of maps, a MapSelectDataAsset */
#define MAPS_CLASS "MapSelectDataAsset"
#define MAPS_LIST 0x30        /* rows of MAP_ROW bytes: the level's name, and at MAP_LABEL what the menu calls it */
#define MAP_ROW 120
#define MAP_LABEL 0x10
#define MAPS_MOST 128
#define STOPS_AT 0x390        /* game instance: the list of all stops, a TransitDataAsset: the places the game's own map menu names */
#define STOPS_CLASS "TransitDataAsset"
#define STOPS_LIST 0x40       /* rows of STOP_ROW bytes: what the menu calls it, the tag of its place, its level */
#define STOP_ROW 192
#define STOP_NAME 0x08
#define STOP_ID 0x20
#define STOP_LEVEL 0x28
#define STOPS_MOST 256

/* A text out of a table of strings points at the key it has there, which points at the entry. The key and the table begin with
 * their own address, the entry with that of its table. Until the game has shown the text once the key points at no entry: then
 * it is looked up in the table, a map of rows. The object that holds a table has the name that the table's id ends with. */
#define TEXT_KEY 0x18
#define KEY_TABLE 0x18
#define KEY_STRING 0x20
#define KEY_ENTRY 0x38
#define ENTRY_SOURCE 0x10
#define ENTRY_SHOWN 0x20
#define TABLE_CLASS "StringTable"
#define TABLE_AT 0x28
#define TABLE_ROWS 0x30
#define TABLE_ENTRY 40        /* bytes of a row: the key, and the entry at +16 */
#define TABLE_ENTRIES_MOST 8000

/* What the player has done: in the profile, as lists of strings of JSON. Checked by what the strings begin with. */
#define PROFILE_CLASS "PlayerProfile"
#define DONE_AT 0x3E0         /* profile: ChallengesPersistentData, which begins with its version as a string */
#define DONE_HISTORIC 0x38    /* in that: HistoricalChallengesData */
#define DONE_COUNT 0x58       /* and CompletedHistoricalChallengeCount */
#define WORK_AT 0x5C0         /* profile: QuestsPersistentData, which begins with its version too */
#define WORK_SAVES 0x10       /* in that: QuestsDatas, a map of name to what one save has */
#define WORK_ROW 0x170        /* its rows: the name, what that save has, and two numbers of the map */
#define WORK_VALUE 8
#define WORK_ACTIVE 0x10      /* in that: ActiveQuests, and then CompletedQuests, a list of names */
#define WORK_PAST 0x20
#define JSON_MOST 12000       /* characters of one string */
#define HISTORIC 8            /* _challengeScope: the tricks somebody once did at a place */
#define PLACE_ROW 16          /* a row of _locationList: where it starts and where it ends, two names */

/* MovementMode 6 is the game's own, and CustomMovementMode says which */
#define MODE_CUSTOM 6
enum { RIDING = 1, IN_AIR = 2, MOUNTING = 4, BAILING = 5, REPLAYING = 6 };

/* What the game marks in a level. Ledges are mostly NOT among them: the game takes any hard edge of the level for one, and finds
 * it while the skater comes down. The places for challenges have the names their makers gave them ("SomeGapStart"), and the
 * challenges name their places by those. */
#define GRIND_IS_RAIL 1       /* _grindType: 0 a ledge, 1 a rail */
#define EVENT_IS_CHALLENGE 3  /* _locationType: 1 and 2 belong to the tutorial */
#define LEVEL_ACTORS 0x20     /* a level: the list of its things lies so far before OwningWorld */
#define WORLD_AT 0x1C0        /* a piece: how it is turned (4 numbers), where it is (+0x10), how large (+0x20), in the level */
#define WORLD_SIZE 0x30
#define KNOT 0x2C             /* a point of a curve, whose list comes first in SplineCurves: when, where (+4), how it arrives (+0x10) and leaves (+0x1C), which kind of curve (+0x28) */
#define ROW_SIZE 64           /* one of many: 16 numbers, how it is turned and sized and where it is, seen from its component */
#define CURVE_LOOPS 0x10      /* after the list: the last point goes back to the first */

/* The engine (Unreal 4.27) */
#define OBJ_FLAGS 0x08
#define FLAG_DEFAULTS 0x10u   /* the values of a class, no thing of it */
#define OBJ_INDEX 0x0C
#define OBJ_CLASS 0x10
#define OBJ_NAME 0x18
#define OBJ_OUTER 0x20
#define OBJ_HEAD 0x28
#define CLASS_SUPER 0x40
#define CLASS_FIELDS 0x50
#define FIELD_KIND 0x08
#define FIELD_NEXT 0x20
#define FIELD_NAME 0x28
#define FIELD_SIZE 0x3C
#define FIELD_AT 0x4C
#define FIELD_BIT 0x78        /* how wide, which byte, two masks */
#define FIELD_ROW 0x78        /* of a list: the field that says what its rows are; there again the struct they are */
#define FIELD_HEAD 0x80
#define TABLE_ROW 24          /* the table of all objects: pieces of 65536 rows */
#define TABLE_PIECE 65536u
#define NAMES_BLOCKS 0x10     /* the pool of names: how many blocks (+8), how full the last is (+12), the blocks */
