/* A made-up game built like GTA III, for the tests: each thing has a member of its own instead of bits, places are
 * floats, and the found and the total are numbers the program keeps. */
#include "gta_de.h"

static const char *const WATCH[] = { "PlayApart.exe", NULL };
static const Collect COLLECT[] = {
    { .kind = "packages", .total = 100, .model = NO, .type = 5, .in_player = 0x40, .total_in_player = 0x44 },
    { .kind = "rampages", .total = 20, .model = NO, .type = NO, .model_at = F_RAMPAGE_MODEL, .counter_at = F_RAMPAGES, .total_at = F_RAMPAGES_TOTAL },
    { .kind = "jumps", .total = 20, .model = NO, .type = NO, .counter_at = F_JUMPS, .total_at = F_JUMPS_TOTAL },
};
const Game GAME = {
    .id = "gta-3", .title = "Test game", .exe = "Apart.exe",
    .exe_path = "Gameface/Binaries/Win64/Apart.exe", .starter = "PlayApart.exe", .watch = WATCH,
    .port = 1, .max_image = 0x7000000, .world = 2000,
    .place = {
        [F_PLAYERS] = { "48 8D 0D ?? ?? ?? ?? A1", 3, 7, 0 },
        [F_RADAR] = { "48 8D 0D ?? ?? ?? ?? A2", 3, 7, 0 },
        [F_PICKUPS] = { "48 8D 0D ?? ?? ?? ?? A5", 3, 7, 0 },
        [F_RAMPAGE_MODEL] = { "0F B7 15 ?? ?? ?? ?? B0", 3, 7, 0 },
        [F_JUMPS] = { "8B 05 ?? ?? ?? ?? B1", 2, 6, 0 },
        [F_JUMPS_TOTAL] = { "8B 05 ?? ?? ?? ?? B2", 2, 6, 0 },
        [F_RAMPAGES] = { "8B 05 ?? ?? ?? ?? B3", 2, 6, 0 },
        [F_RAMPAGES_TOTAL] = { "8B 05 ?? ?? ?? ?? B4", 2, 6, 0 },
        [F_AREA] = { "8B 05 ?? ?? ?? ?? B5", 2, 6, 0 },
    },
    .at = {
        .player_size = 0x100, .player_ped = 0, .player_wanted = NO, .player_money = NO,
        .wanted_stars = 0x18, .wanted_stars_size = 4, .ped_wanted = 0x300,
        .entity_matrix = NO, .entity_pos = 0x38, .entity_forward = 0x18, .entity_heading = NO, .entity_area = NO,
        .ped_health = 0x100, .ped_armour = 0x104, .ped_vehicle = NO, .ped_in_vehicle = NO, .ped_weapons = NO, .ped_slot = NO, .vehicle_health = NO,
        .blip_count = 32, .blip_size = 0x30, .blip_colour = 0, .blip_entity = 8, .blip_pos = 0x14, .blip_icon = 0x2C,
        .blip_type = 4, .blip_display = 0x2A, .blip_in_use = 0x23, .blip_mark = 0x2E,
        .ped_size = NO, .vehicle_size = NO, .object_size = NO,
        .pickup_count = 336, .pickup_size = 0x20, .pickup_spot = 0x14, .pickup_model = 0x10, .pickup_type = 0, .pickup_flags = 1,
    },
    .collect = COLLECT, .ncollect = sizeof COLLECT / sizeof *COLLECT,
};
