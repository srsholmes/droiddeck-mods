/* A made-up game for the tests, and the shortest example of a game table: fields left out are not known, and what
 * hangs on them is not sent. Layout members that can't be 0 by accident must say NO. */
#include "gta_de.h"

static const char *const WATCH[] = { "PlayTest.exe", "Test.exe", NULL };
static const Collect COLLECT[] = {
    { .kind = "packages", .total = 100, .model = 953, .type = NO, .counter = 0x200, .counter_old = 0x100 }, /* pickups of one model, and the game's own counter */
    { .kind = "tags", .total = 40, .model = NO, .type = NO, .tags = 1 },
    { .kind = "jumps", .total = 32, .model = NO, .type = NO, .counter = 0x300 }, /* only a counter is known */
    { .kind = "rampages", .total = 35, .model = NO, .type = NO, .in_player = 0x40 }, /* counted in the player's record */
};
static const Art ART_LIST[] = { { "Gameface/Content/Common/Fonts/Test.ufont", 0, 0 }, { "Gameface/Content/UI/T_Gone_BC", 64, 0 }, { "Gameface/Content/Radar/Pathfinding/NODES", 0, ART_ROADS }, { "Gameface/Content/Radar/Pathfinding/NODES", 0, ART_PATHS } };

const Game GAME = {
    .id = "gta-vc", .title = "Test game", .exe = "Test.exe",
    .exe_path = "Gameface/Binaries/Win64/Test.exe", .starter = "PlayTest.exe", .watch = WATCH,
    .port = 1, .max_image = 0x7000000, .world = 2000, .split_build = 17,
    .place = {
        [F_PLAYERS] = { "48 8D 0D ?? ?? ?? ?? A1", 3, 7, 0 },
        [F_RADAR] = { "48 8D 0D ?? ?? ?? ?? A2", 3, 7, 0 },
        [F_SCRIPT] = { "48 8D 0D ?? ?? ?? ?? A3", 3, 7, 0 },
        [F_ON_MISSION] = { "8B 05 ?? ?? ?? ?? A4", 2, 6, 0 },
        [F_PICKUPS] = { "48 8D 0D ?? ?? ?? ?? A5", 3, 7, 0 },
        [F_TAGS] = { "48 8D 0D ?? ?? ?? ?? A6", 3, 7, 0 },
        [F_TAG_COUNT] = { "48 63 15 ?? ?? ?? ?? A7", 3, 7, 0 },
        [F_HOUR] = { "0F B6 35 ?? ?? ?? ?? A8", 3, 7, 0 },
        [F_MINUTE] = { "0F B6 35 ?? ?? ?? ?? A9", 3, 7, 0 },
        [F_PED_POOL] = { "48 8B 15 ?? ?? ?? ?? AA", 3, 7, 0 },
        [F_VEHICLE_POOL] = { "48 8B 15 ?? ?? ?? ?? AB", 3, 7, 0 },
    },
    .at = {
        .player_size = 0x100, .player_ped = 0, .player_wanted = 8, .player_money = 0x20, .player_max_health = 0x30, .player_max_armour = 0x31,
        .wanted_stars = 0x10, .wanted_stars_size = 1,
        .entity_matrix = NO, .entity_pos = 0x10, .entity_forward = 0x20, .entity_heading = NO, .entity_area = NO,
        .ped_health = 0x100, .ped_armour = 0x104, .ped_max_health = 0x108, .ped_vehicle = 0x110, .ped_in_vehicle = 0x118, .in_vehicle_mask = 1,
        .ped_weapons = NO, .ped_slot = NO,
        .vehicle_health = 0x200,
        .blip_count = 32, .blip_size = 0x20, .blip_colour = 0, .blip_entity = 4, .blip_pos = 8, .blip_icon = 0x18, .blip_flags = 0x19, .blip_kind = 0x1A,
        .blip_used = 1, .blip_waypoint = 0x40,
        .ped_size = 0x200, .vehicle_size = 0x300, .object_size = NO,
        .pickup_count = 32, .pickup_size = 0x18, .pickup_pos = 0, .pickup_model = 8, .pickup_type = 10, .pickup_flags = 11,
        .tag_max = 40, .tag_size = 0x10, .tag_done = 228,
    },
    .collect = COLLECT, .ncollect = sizeof COLLECT / sizeof *COLLECT,
    .pak = "Gameface/Content/Paks/test.pak",
    .radar = "Gameface/Content/Radar/", .radar_blueprint = "BP_Radar",
    .art = ART_LIST, .nart = sizeof ART_LIST / sizeof *ART_LIST,
};
