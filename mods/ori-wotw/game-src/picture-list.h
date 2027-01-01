// Which of the game's pictures the page uses, by their names in the game. Shared with test/pictures.c.
#ifndef PICTURE_LIST_H
#define PICTURE_LIST_H
#include "pictures.h"

// One file per area, made when Ori first gets there: {the game's number for the area, texture} in resources.assets.
static const struct { int area; const char *name; } area_maps[] = {
    {1, "willOfTheWispsAreaMap"}, {2, "kwolokAreaMap"},         {3, "wellspringGladesAreaMap"}, {4, "waterMillAreaMap"},
    {5, "howlsOriginAreaMap"},    {6, "petrifiedForestAreaMap"}, {7, "winterForestAreaMap"},     {8, "lagoonAreaMap"},
    {9, "cordycepsAreaMap"},      {11, "windsweptWastesAreaMap"}, {13, "desertRuinsAreaMap"},    {14, "willowsEndAreaMap"},
};
#define AREA_MAPS ((int)(sizeof area_maps / sizeof *area_maps))

// One file with the rest, from sharedassets1.assets.
static struct picture art[] = {
    {.name = "worldMapPlayerMarker", .most = 256},
    // paintings, behind the rooms
    {.name = "willOfTheWispsAreaIcon", .most = 512}, {.name = "kwolokAreaIcon", .most = 512}, {.name = "wellspringGladesAreaIcon", .most = 512},
    {.name = "waterMillAreaIcon", .most = 512}, {.name = "howlsOriginAreaIcon", .most = 512}, {.name = "petrifiedForestAreaIcon", .most = 512},
    {.name = "winterForestRaceAreaIcon", .most = 512}, {.name = "lagoonAreaIcon", .most = 512}, {.name = "cordycepsAreaIcon", .most = 512},
    {.name = "winsweptWastesAreaIcon", .most = 512}, {.name = "desertRuinsAreaIcon", .most = 512}, {.name = "willowsEndAreaIcon", .most = 512},
    // on the map
    {.name = "healthUpgradeIcon", .most = 128}, {.name = "energyUpgradeIcon", .most = 128}, {.name = "legendSpiritShard", .most = 128},
    {.name = "uiSpiritShardSlotMapIcon", .most = 128}, {.name = "uiOreMapIcon", .most = 128}, {.name = "experienceIcon", .most = 128},
    {.name = "uiKeystoneMapIcon", .most = 128}, {.name = "UiInventorySeedIcon1", .most = 128}, {.name = "teleporterIcon", .most = 128},
    {.name = "mapstoneIcon", .most = 128}, {.name = "breakableWallIcon", .most = 128}, {.name = "breakableGroundIcon", .most = 128},
    {.name = "legendNPC", .most = 128}, {.name = "uiQuestObject1MapIcon", .most = 128}, {.name = "uiQuestObject2MapIcon", .most = 128},
    // quests
    {.name = "MainQuestSpiritTreeIcon", .most = 256},
    // what can lie on a button
    {.name = "abilityIconSword", .most = 128}, {.name = "abilityIconHammer", .most = 128}, {.name = "abilityIconBow", .most = 128},
    {.name = "abilityIconTorch", .most = 128}, {.name = "abilityIconLightBurst", .most = 128}, {.name = "abilityIconRegenerate", .most = 128},
    {.name = "abilityIconBlaze", .most = 128}, {.name = "abilityIconSpiritSentry", .most = 128}, {.name = "abilityIconSpiritSpear", .most = 128},
    {.name = "abilityIconChakram", .most = 128}, {.name = "abilityIconHomingMissile", .most = 128}, {.name = "abilityIconFlash", .most = 128},
    // shards
    {.name = "shardFocus", .most = 128}, {.name = "reckless", .most = 128}, {.name = "ShardTripleJump", .most = 128}, {.name = "ShardAntiair", .most = 128},
    {.name = "ShardSwap", .most = 128}, {.name = "ShardSpiritMagnet", .most = 128}, {.name = "ShardArrowSplinter", .most = 128},
    {.name = "ShardReckless", .most = 128}, {.name = "ShardFrenzy", .most = 128}, {.name = "ShardBarrier", .most = 128},
    {.name = "ShardSpiritLuck", .most = 128}, {.name = "ShardVitality", .most = 128}, {.name = "ShardEnergyLuck", .most = 128},
    {.name = "ShardEnergy", .most = 128}, {.name = "ShardBloodPact", .most = 128}, {.name = "ShardLastResort", .most = 128},
    {.name = "ShardSense", .most = 128}, {.name = "ShardUltraBash", .most = 128}, {.name = "ShardUltraLeash", .most = 128},
    {.name = "ShardRecycler", .most = 128}, {.name = "ShardCounterStrike", .most = 128}, {.name = "ShardHollowEnergy", .most = 128}, {.name = "ShardAggressor", .most = 128},
    {.name = "ShardGlue", .most = 128}, {.name = "ShardCombatLuck", .most = 128}, {.name = "ShardSpiritPower", .most = 128},
    {.name = "ShardUntouchable", .most = 128}, {.name = "ShardUntouchable2", .most = 128}, {.name = "ShardMirrorStrike", .most = 128}, {.name = "ShardFracture", .most = 128},
    {.name = "ShardChainLighting", .most = 128}, {.name = "ShardUnknown", .most = 128},
};
#define ART ((int)(sizeof art / sizeof *art))
#endif
