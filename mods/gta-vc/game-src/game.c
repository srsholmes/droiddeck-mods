/* Where GRAND THEFT AUTO: VICE CITY - THE DEFINITIVE EDITION keeps what the page shows. Worked out by reading
 * ViceCity.exe 1.0.113.21181 (Steam build 16390876): each code pattern was there exactly once, and the code around
 * it reads or writes the value that way. No value has been seen in the running game yet.
 * signatures.json holds the proof of each. */
#include "gta_de.h"

static const char *const WATCH[] = { "PlayGTAViceCity.exe", "Rockstar-Games-Launcher.exe", "Launcher.exe", "LauncherPatcher.exe", "-RockstarService.exe",
                                     "RockstarErrorHandler.exe", "SocialClubHelper.exe", "ViceCity.exe", NULL };

/* The totals are used when the game's own number can't be read. */
static const Collect COLLECT[] = {
    { .kind = "packages", .total = 100, .model = NO, .type = 6, .in_player = 0xF8, .total_in_player = 0xFC }, /* only a hidden package is of type 6 */
    { .kind = "rampages", .total = 35, .model = NO, .type = NO, .counter_at = F_RAMPAGES, .total_at = F_RAMPAGES_TOTAL }, /* which pickups they are is not known */
    { .kind = "jumps", .total = 36, .model = NO, .type = NO, .counter_at = F_JUMPS, .total_at = F_JUMPS_TOTAL },
};

#define UI "Gameface/Content/ViceCity/UI/"
#define ICON UI "Textures/Radar/T_hud_"
#define GUN UI "Textures/Weapons/T_hud_"
#define LOAD UI "Textures/Loading/T_GTA-VICE-LOADING-"
static const Art ART_LIST[] = {
    { "Gameface/Content/Common/Fonts/GTAVC-Regular.ufont", 0, 0 }, { "Gameface/Content/Common/Fonts/RageItalicCom.ufont", 0, 0 },
    { "Gameface/Content/OriginalData/ViceCity/data/navig.zon", 0, 0 }, /* text: the districts and their corners */
    { "Gameface/Content/ViceCity/Radar/Pathfinding/NODES", 0, ART_ROADS }, { "Gameface/Content/ViceCity/Radar/Pathfinding/NODES", 0, ART_PATHS },
    { ICON "SunYard_BC", 64, 0 }, { ICON "bikers_BC", 64, 0 }, { ICON "boatyard_BC", 64, 0 }, { ICON "club_BC", 64, 0 }, { ICON "cubans_BC", 64, 0 },
    { ICON "filmstudio_BC", 64, 0 }, { ICON "gun_BC", 64, 0 }, { ICON "haitians_BC", 64, 0 }, { ICON "hardware_BC", 64, 0 }, { ICON "icecream_BC", 64, 0 },
    { ICON "kcabs_BC", 64, 0 }, { ICON "lovefist_BC", 64, 0 }, { ICON "phone_BC", 64, 0 }, { ICON "printworks_BC", 64, 0 }, { ICON "property_BC", 64, 0 },
    { ICON "radar_avery_BC", 64, 0 }, { ICON "radar_biker_BC", 64, 0 }, { ICON "radar_cortez_BC", 64, 0 }, { ICON "radar_diaz_BC", 64, 0 },
    { ICON "radar_kent_BC", 64, 0 }, { ICON "radar_lawyer_BC", 64, 0 }, { ICON "radar_phil_BC", 64, 0 }, { ICON "radar_save_BC", 64, 0 },
    { ICON "radar_strip_BC", 64, 0 }, { ICON "spray_BC", 64, 0 }, { ICON "tommy_BC", 64, 0 }, { ICON "tshirt_BC", 64, 0 },
    { UI "Textures/Radar/T_radar_waypoint_BC", 64, 0 },
    { GUN "fist_BC", 256, 0 }, { GUN "Brass-Knuckles_BC", 256, 0 }, { GUN "screwdriver_BC", 256, 0 }, { GUN "golf_BC", 256, 0 }, { GUN "baton_BC", 256, 0 },
    { GUN "knife_BC", 256, 0 }, { GUN "bat_BC", 256, 0 }, { GUN "hammer_BC", 256, 0 }, { GUN "cleaver_BC", 256, 0 }, { GUN "machette_BC", 256, 0 },
    { GUN "katana_BC", 256, 0 }, { GUN "chainsaw_BC", 256, 0 }, { GUN "grenade_BC", 256, 0 }, { GUN "detonator_grenade_BC1", 256, 0 }, { GUN "teargas_BC", 256, 0 },
    { GUN "molotov_BC", 256, 0 }, { GUN "pistol_BC", 256, 0 }, { GUN "python_BC", 256, 0 }, { GUN "chromedshotgun_BC", 256, 0 }, { GUN "spaz_BC", 256, 0 },
    { GUN "stubbs_BC", 256, 0 }, { GUN "tec9_BC", 256, 0 }, { GUN "uzi_BC", 256, 0 }, { GUN "uzi2_BC", 256, 0 }, { GUN "mp5_BC", 256, 0 }, { GUN "m4_BC", 256, 0 },
    { GUN "rugger_BC", 256, 0 }, { GUN "sniper_BC", 256, 0 }, { GUN "sniper2_BC", 256, 0 }, { GUN "rocket_BC", 256, 0 }, { GUN "flame_BC", 256, 0 },
    { GUN "m60_BC", 256, 0 }, { GUN "minigun_BC", 256, 0 }, { GUN "detonator_BC", 256, 0 }, { GUN "camera_BC", 256, 0 },
    { LOAD "1_BC", 0, 0 }, { LOAD "2_BC", 0, 0 }, { LOAD "5_BC", 0, 0 },
    { UI "Materials/T_UI_PauseMenu_bg_BC", 1024, 0 }, { UI "Materials/T_UI_Logo_VC_BC", 512, 0 },
};

const Game GAME = {
    .id = "gta-vc", .title = "GTA Vice City DE", .exe = "ViceCity.exe",
    .exe_path = "Gameface/Binaries/Win64/ViceCity.exe", .starter = "PlayGTAViceCity.exe", .watch = WATCH,
    .port = 27477, .max_image = 0x7000000, .world = 2000,
    .place = {
        [F_PLAYERS] = { "48 8D 35 ?? ?? ?? ?? 48 69 C8 A8 01 00 00 8B 84 31 F0 00 00 00", 3, 7, 0x5247A90 },
        [F_FOCUS] = { "0F B6 05 ?? ?? ?? ?? 48 8D 56 18 48 69 C8 A8 01 00 00 41 B8 01 00 00 00 42 8B 84 29", 3, 7, 0x508749B },
        [F_RADAR] = { "44 0F B7 C9 4C 8D 15 ?? ?? ?? ?? 3B C8 74 12 49 6B C9 38 41 C1 E8 10 66 46 3B 44 11 24 41 0F 44 C1", 7, 11, 0x5244C80 },
        [F_SCRIPT] = { "8B 46 18 4C 8D 15 ?? ?? ?? ?? FF C0 89 46 18 44 8B C0 FF C0 42 0F BE 14 10 41 8D 40 02 43 0F B6 0C 10 89 46 18 C1 E2 08 0B D1 0F B7 C2 89 05", 6, 10, 0x5047AE0 },
        [F_ON_MISSION] = { "FF C0 42 0F BE 14 10 41 8D 40 02 43 0F B6 0C 10 89 46 18 C1 E2 08 0B D1 0F B7 C2 89 05", 29, 33, 0x4F770F4 },
        /* 4 bytes before the list: the place is the first thing in an entry, and 0 means "none" in the layout below */
        [F_PICKUPS] = { "4C 8D 2D ?? ?? ?? ?? 45 8B E1 44 8B FA 4C 8B F1 8D 43 F5 A8 FD", 3, 3, 0x522767C },
        [F_HOUR] = { "0F B6 05 ?? ?? ?? ?? 48 8D 51 18 89 05 ?? ?? ?? ?? 41 B8 02 00 00 00 0F B6 05", 3, 7, 0x4F83DF7 },
        [F_MINUTE] = { "0F B6 05 ?? ?? ?? ?? 48 8D 51 18 89 05 ?? ?? ?? ?? 41 B8 02 00 00 00 0F B6 05", 26, 30, 0x4F83DF6 },
        [F_PED_POOL] = { "4C 8B 05 ?? ?? ?? ?? 48 8B CA 48 C1 F9 08 49 8B 40 08 38 14 01 75 0C 48 69 F9 78 0B 00 00 49 03 38 EB 02 33 FF F3 0F 2C 87 E8 04 00 00", 3, 7, 0x545DE38 },
        [F_VEHICLE_POOL] = { "4C 8B 05 ?? ?? ?? ?? 48 8B CA 48 C1 F9 08 49 8B 40 08 38 14 01 75 17 48 69 D9 B8 07 00 00 49 03 18 F3 0F 2C 83 20 03 00 00", 3, 7, 0x545DE30 },
        [F_OBJECT_POOL] = { "48 8B 15 ?? ?? ?? ?? 49 8B C8 48 C1 F9 08 48 8B 42 08 44 38 04 01 75 69 48 69 C1 70 02 00 00", 3, 7, 0x545DE48 },
        [F_JUMPS] = { "8B 05 ?? ?? ?? ?? FF C0 89 05 ?? ?? ?? ?? 83 F8 24", 2, 6, 0x51155B0 },
        [F_JUMPS_TOTAL] = { "75 38 8B 05 ?? ?? ?? ?? 4C 8D 4C 24 30 89 44 24 34 48 8D 54 24 34 8B 05 ?? ?? ?? ?? 48 8D 0D ?? ?? ?? ?? 45 33 C0 89 44 24 30 89 7C 24 20", 24, 28, 0x511559C },
        [F_RAMPAGES] = { "75 3A 8B 05 ?? ?? ?? ?? 4C 8D 4C 24 30 89 44 24 34 48 8D 54 24 34 8B 05 ?? ?? ?? ?? 48 8D 0D ?? ?? ?? ?? 33 FF 89 44 24 30 45 33 C0", 4, 8, 0x5110DB8 },
        [F_RAMPAGES_TOTAL] = { "75 3A 8B 05 ?? ?? ?? ?? 4C 8D 4C 24 30 89 44 24 34 48 8D 54 24 34 8B 05 ?? ?? ?? ?? 48 8D 0D ?? ?? ?? ?? 33 FF 89 44 24 30 45 33 C0", 24, 28, 0x5110DBC },
        [F_AREA] = { "39 05 ?? ?? ?? ?? 89 05 ?? ?? ?? ?? 0F 95 C3 E8", 2, 6, 0x545DC44 },
    },
    .at = {
        .player_size = 0x1A8, .player_ped = 0, .player_wanted = NO, .player_money = 0xF0, .player_max_health = 0x197, .player_max_armour = 0x198,
        .ped_wanted = 0x898, .wanted_stars = 0x20, .wanted_stars_size = 4,
        .entity_matrix = NO, .entity_pos = 0x38, .entity_forward = 0x18, .entity_heading = NO, .entity_area = NO,
        .ped_health = 0x4E4, .ped_armour = 0x4E8, .ped_vehicle = 0x550, .ped_in_vehicle = 0x558, .in_vehicle_mask = 0xFF,
        .ped_weapons = 0x5E8, .weapon_count = 10, .weapon_size = 0x20, .weapon_type = 0, .weapon_clip = 8, .weapon_total = 0xC, .ped_slot = 0x734,
        .vehicle_health = 0x320,
        .blip_count = 75, .blip_size = 0x38, .blip_colour = 0, .blip_entity = 8, .blip_pos = 0x18, .blip_icon = 0x34,
        .blip_type = 4, .blip_display = 0x32, .blip_in_use = 0x27, .blip_mark = 0x36,
        .ped_size = 0xB78, .vehicle_size = 0x7B8, .object_size = 0x270,
        .pickup_count = 336, .pickup_size = 0x3C, .pickup_spot = 0x04, .pickup_model = 0x2C, .pickup_type = 0x3A, .pickup_flags = 0x3B,
    },
    .collect = COLLECT, .ncollect = sizeof COLLECT / sizeof *COLLECT,
    .pak = "Gameface/Content/Paks/pakchunk0-WindowsNoEditor.pak",
    .oodle = "Engine/Binaries/ThirdParty/Oodle/Win64/oo2core_8_win64.dll",
    .radar = "Gameface/Content/ViceCity/Radar/", .radar_blueprint = "BP_Radar_VC",
    .art = ART_LIST, .nart = sizeof ART_LIST / sizeof *ART_LIST, .art_more = 2,
};
