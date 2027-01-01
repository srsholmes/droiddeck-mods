/* Where GRAND THEFT AUTO III - THE DEFINITIVE EDITION keeps what the page shows. Worked out by reading
 * LibertyCity.exe 1.0.113.21181 (Steam build 16390603): each code pattern was there exactly once, and the code
 * around it reads or writes the value that way. No value has been seen in the running game yet.
 * signatures.json holds the proof of each. */
#include "gta_de.h"

static const char *const WATCH[] = { "PlayGTA3.exe", "Rockstar-Games-Launcher.exe", "Launcher.exe", "LauncherPatcher.exe", "-RockstarService.exe",
                                     "RockstarErrorHandler.exe", "SocialClubHelper.exe", "LibertyCity.exe", NULL };

/* The totals are what the game's own script sets; they are used when the game's number can't be read. */
static const Collect COLLECT[] = {
    { .kind = "packages", .total = 100, .model = NO, .type = 5, .in_player = 0x100, .total_in_player = 0x104 }, /* only a hidden package is of type 5 */
    { .kind = "rampages", .total = 20, .model = NO, .type = NO, .model_at = F_RAMPAGE_MODEL, .counter_at = F_RAMPAGES, .total_at = F_RAMPAGES_TOTAL },
    { .kind = "jumps", .total = 20, .model = NO, .type = NO, .counter_at = F_JUMPS, .total_at = F_JUMPS_TOTAL }, /* their places are not known */
};

#define UI "Gameface/Content/GTA3/UI/"
#define ICON UI "Textures/Radar/T_radar_"
#define GUN UI "Textures/Weapons/T_"
#define WON UI "Textures/Achievements/"
static const Art ART_LIST[] = {
    { "Gameface/Content/Common/Fonts/BankGothicMdBT.ufont", 0, 0 },
    { "Gameface/Content/GTA3/Radar/Pathfinding/NODES", 0, ART_ROADS }, { "Gameface/Content/GTA3/Radar/Pathfinding/NODES", 0, ART_PATHS },
    { ICON "asuka_BC", 64, 0 }, { ICON "bomb_BC", 64, 0 }, { ICON "cat_BC", 64, 0 }, { ICON "centre_BC", 64, 0 }, { ICON "copcar_BC", 64, 0 },
    { ICON "don_BC", 64, 0 }, { ICON "eight_BC", 64, 0 }, { ICON "el_BC", 64, 0 }, { ICON "ice_BC", 64, 0 }, { ICON "joey_BC", 64, 0 },
    { ICON "kenji_BC", 64, 0 }, { ICON "liz_BC", 64, 0 }, { ICON "luigi_BC", 64, 0 }, { ICON "north_BC", 64, 0 }, { ICON "ray_BC", 64, 0 },
    { ICON "sal_BC", 64, 0 }, { ICON "save_BC", 64, 0 }, { ICON "spray_BC", 64, 0 }, { ICON "tony_BC", 64, 0 }, { ICON "waypoint_BC", 64, 0 },
    { ICON "weapon_BC", 64, 0 },
    { GUN "fist_BC", 256, 1 }, { GUN "bat_BC", 256, 1 }, { GUN "pistol_BC", 256, 1 }, { GUN "uzi_BC", 256, 1 }, { GUN "shotgun_BC", 256, 1 },
    { GUN "ak47_BC", 256, 1 }, { GUN "m16_BC", 256, 1 }, { GUN "sniper_BC", 256, 1 }, { GUN "rocket_BC", 256, 1 }, { GUN "flame_BC", 256, 1 },
    { GUN "molotov_BC", 256, 1 }, { GUN "grenade_BC", 256, 1 }, { GUN "detonator_BC", 256, 1 },
    { UI "Materials/T_UI_PauseMenu_bg_BC", 1024, 0 }, { UI "Materials/T_UI_Logo_GTA3_BC", 512, 0 },
    { UI "Textures/Loading/T_GTA-3-LOADING-4_BC", 0, 0 }, { UI "Textures/Loading/T_GTA-3-LOADING-2_BC", 0, 0 },
    { WON "T_GTA3_LibertyCitySecrets_BC", 256, 0 }, { WON "T_GTA3_WheelsUp_BC", 256, 0 }, { WON "exclusive/T_GTA3_BloodStreets_BC", 256, 0 },
};

const Game GAME = {
    .id = "gta-3", .title = "GTA III DE", .exe = "LibertyCity.exe",
    .exe_path = "Gameface/Binaries/Win64/LibertyCity.exe", .starter = "PlayGTA3.exe", .watch = WATCH,
    .port = 27478, .max_image = 0x7000000, .world = 2000,
    .place = {
        [F_PLAYERS] = { "4C 8D 35 ?? ?? ?? ?? 48 69 C0 78 01 00 00 4A 8B 04 30 F3 0F 2C 88 30 04 00 00", 3, 7, 0x516E060 },
        [F_RADAR] = { "48 8D 05 ?? ?? ?? ?? 48 8B DA 48 8D 0D ?? ?? ?? ?? 0F 1F 00 80 78 F5 01 48 8D 35 ?? ?? ?? ??", 27, 31, 0x516D700 },
        [F_SCRIPT] = { "8B 51 18 48 8D 3D ?? ?? ?? ?? 48 03 D7", 6, 10, 0x4FD0470 },
        [F_ON_MISSION] = { "8B 05 ?? ?? ?? ?? 85 C0 74 ?? 46 39 BC 08 ?? ?? ?? ??", 2, 6, 0x4FC18CC },
        [F_PICKUPS] = { "4C 8D 25 ?? ?? ?? ?? 4C 8B F1 4C 8D 15 ?? ?? ?? ??", 3, 7, 0x5154640 },
        [F_HOUR] = { "0F B6 05 ?? ?? ?? ?? 48 8D 51 18 89 05 ?? ?? ?? ?? 41 B8 02 00 00 00 0F B6 05 ?? ?? ?? ?? 89 05 ?? ?? ?? ??", 3, 7, 0x4FC3066 },
        [F_MINUTE] = { "0F B6 05 ?? ?? ?? ?? 48 8D 51 18 89 05 ?? ?? ?? ?? 41 B8 02 00 00 00 0F B6 05 ?? ?? ?? ?? 89 05 ?? ?? ?? ??", 26, 30, 0x4FC3067 },
        [F_PED_POOL] = { "4C 8B 05 ?? ?? ?? ?? 48 8B CA 48 C1 F9 08 49 8B 40 08 38 14 01 0F 85 ?? ?? ?? ?? 48 69 C9 20 09 00 00 49 03 08", 3, 7, 0x53D7470 },
        [F_VEHICLE_POOL] = { "48 8B 3D ?? ?? ?? ?? 48 8B CA 48 C1 F9 08 48 8B 47 08 38 14 01 75 ?? 4C 69 F9 A0 07 00 00 4C 03 3F F3 41 0F 2C 87 30 03 00 00", 3, 7, 0x53D74A8 },
        [F_OBJECT_POOL] = { "4C 8B 05 ?? ?? ?? ?? 48 8B CA 48 C1 F9 08 49 8B 40 08 38 14 01 0F 85 ?? ?? ?? ?? 48 69 F9 B0 02 00 00 49 03 38 0F 84 ?? ?? ?? ?? 0F B7 43 22 66", 3, 7, 0x53D74B8 },
        [F_RAMPAGE_MODEL] = { "0F B7 15 ?? ?? ?? ?? 48 8D 35 ?? ?? ?? ?? 0F BF 41 78 48 8B D9 3B C2 75 ??", 3, 7, 0x4D677DC },
        [F_JUMPS] = { "83 FB 06 75 ?? 8B 05 ?? ?? ?? ?? 4C 8D 45 20 89 45 20 48 8D 15 ?? ?? ?? ?? 8B 05 ?? ?? ?? ?? 45 33 C9", 7, 11, 0x50388B8 },
        [F_JUMPS_TOTAL] = { "83 FB 06 75 ?? 8B 05 ?? ?? ?? ?? 4C 8D 45 20 89 45 20 48 8D 15 ?? ?? ?? ?? 8B 05 ?? ?? ?? ?? 45 33 C9", 27, 31, 0x50388BC },
        [F_RAMPAGES] = { "83 FB 04 75 ?? 8B 05 ?? ?? ?? ?? 4C 8D 45 20 89 45 20 48 8D 15 ?? ?? ?? ?? 8B 05 ?? ?? ?? ?? 45 33 C9", 7, 11, 0x503945C },
        [F_RAMPAGES_TOTAL] = { "83 FB 04 75 ?? 8B 05 ?? ?? ?? ?? 4C 8D 45 20 89 45 20 48 8D 15 ?? ?? ?? ?? 8B 05 ?? ?? ?? ?? 45 33 C9", 27, 31, 0x5039628 },
    },
    .at = {
        .player_size = 0x178, .player_ped = 0, .player_wanted = NO, .player_money = 0xF8,
        .ped_wanted = 0x7A8, .wanted_stars = 0x18, .wanted_stars_size = 4,
        .entity_matrix = NO, .entity_pos = 0x38, .entity_forward = 0x18, .entity_heading = NO, .entity_area = NO,
        .ped_health = 0x430, .ped_armour = 0x434, .ped_vehicle = 0x498, .ped_in_vehicle = 0x4A0, .in_vehicle_mask = 0xFF,
        .ped_weapons = 0x510, .weapon_count = 13, .weapon_size = 0x20, .weapon_type = 0, .weapon_clip = 8, .weapon_total = 0xC, .ped_slot = 0x6B4,
        .vehicle_health = 0x330,
        .blip_count = 32, .blip_size = 0x30, .blip_colour = 0, .blip_entity = 8, .blip_pos = 0x14, .blip_icon = 0x2C,
        .blip_type = 4, .blip_display = 0x2A, .blip_in_use = 0x23, .blip_mark = 0x2E,
        .ped_size = 0x920, .vehicle_size = 0x7A0, .object_size = 0x2B0,
        .pickup_count = 336, .pickup_size = 0x20, .pickup_spot = 0x14, .pickup_model = 0x10, .pickup_type = 0, .pickup_flags = 1,
    },
    .collect = COLLECT, .ncollect = sizeof COLLECT / sizeof *COLLECT,
    .pak = "Gameface/Content/Paks/pakchunk0-WindowsNoEditor.pak",
    .oodle = "Engine/Binaries/ThirdParty/Oodle/Win64/oo2core_8_win64.dll",
    .radar = "Gameface/Content/GTA3/Radar/", .radar_blueprint = "BP_Radar_GTA3",
    .art = ART_LIST, .nart = sizeof ART_LIST / sizeof *ART_LIST, .art_more = 2,
};
