/* Where GRAND THEFT AUTO: SAN ANDREAS - THE DEFINITIVE EDITION keeps what the page shows. The code patterns and
 * layouts are from mpgtasan (Karimov-Akbar and contributors, MIT; see NOTICES.md). Each pattern was checked against
 * SanAndreas.exe 1.0.113.21181 (Steam build 16391096): exactly one hit. The layouts are checked by reading that
 * program, not yet in the running game. */
#include "gta_de.h"

static const char *const WATCH[] = { "PlayGTASanAndreas.exe", "Rockstar-Games-Launcher.exe", "Launcher.exe", "LauncherPatcher.exe", "-RockstarService.exe",
                                     "RockstarErrorHandler.exe", "SocialClubHelper.exe", "SanAndreas.exe", NULL };

static const Collect COLLECT[] = {
    { .kind = "tags", .total = 100, .model = NO, .type = NO, .tags = 1 },
    { .kind = "snapshots", .total = 50, .model = 1253, .type = 20 }, /* only a pickup the camera takes is type 20 */
    { .kind = "horseshoes", .total = 50, .model = 954, .type = NO },
    { .kind = "oysters", .total = 50, .model = 953, .type = NO },
};

#define TXD "Gameface/Content/SanAndreas/Textures/txd/T_radar_"
#define GUN "Gameface/Content/SanAndreas/UI/Textures/Weapons/T_"
#define LOAD "Gameface/Content/SanAndreas/UI/Textures/Loading/T_SA-LOADING-"
static const Art ART_LIST[] = {
    { "Gameface/Content/Common/Fonts/BankGothicMdBT.ufont", 0, 0 }, { "Gameface/Content/Common/Fonts/Beckett.ufont", 0, 0 },
    { "Gameface/Content/SanAndreas/Radar/Pathfinding/NODES", 0, ART_ROADS }, { "Gameface/Content/SanAndreas/Radar/Pathfinding/NODES", 0, ART_PATHS },
    { TXD "BIGSMOKE_BC", 64, 0 }, { TXD "CATALINAPINK_BC", 64, 0 }, { TXD "CESARVIAPANDO_BC", 64, 0 }, { TXD "CJ_BC", 64, 0 },
    { TXD "CRASH1_BC", 64, 0 }, { TXD "Flag_BC", 64, 0 }, { TXD "LocoSyndicate_BC", 64, 0 }, { TXD "MADDOG_BC", 64, 0 },
    { TXD "MCSTRAP_BC", 64, 0 }, { TXD "OGLOC_BC", 64, 0 }, { TXD "RYDER_BC", 64, 0 }, { TXD "SWEET_BC", 64, 0 },
    { TXD "THETRUTH_BC", 64, 0 }, { TXD "TORENO_BC", 64, 0 }, { TXD "TorenoRanch_BC", 64, 0 }, { TXD "WOOZIE_BC", 64, 0 },
    { TXD "ZERO_BC", 64, 0 }, { TXD "airYard_BC", 64, 0 }, { TXD "ammugun_BC", 64, 0 }, { TXD "barbers_BC", 64, 0 },
    { TXD "boatyard_BC", 64, 0 }, { TXD "bulldozer_BC", 64, 0 }, { TXD "burgerShot_BC", 64, 0 }, { TXD "cash_BC", 64, 0 },
    { TXD "chicken_BC", 64, 0 }, { TXD "dateDisco_BC", 64, 0 }, { TXD "dateDrink_BC", 64, 0 }, { TXD "dateFood_BC", 64, 0 },
    { TXD "diner_BC", 64, 0 }, { TXD "emmetGun_BC", 64, 0 }, { TXD "enemyAttack_BC", 64, 0 }, { TXD "fire_BC", 64, 0 },
    { TXD "gangB_BC", 64, 0 }, { TXD "gangG_BC", 64, 0 }, { TXD "gangN_BC", 64, 0 }, { TXD "gangP_BC", 64, 0 },
    { TXD "gangY_BC", 64, 0 }, { TXD "girlfriend_BC", 64, 0 }, { TXD "gym_BC", 64, 0 }, { TXD "hostpital_BC", 64, 0 },
    { TXD "impound_BC", 64, 0 }, { TXD "light_BC", 64, 0 }, { TXD "mafiaCasino_BC", 64, 0 }, { TXD "modGarage_BC", 64, 0 },
    { TXD "north_BC", 64, 0 }, { TXD "pizza_BC", 64, 0 }, { TXD "police_BC", 64, 0 }, { TXD "propertyG_BC", 64, 0 },
    { TXD "propertyR_BC", 64, 0 }, { TXD "qmark_BC", 64, 0 }, { TXD "race_BC", 64, 0 }, { TXD "runway_BC", 64, 0 },
    { TXD "saveGame_BC", 64, 0 }, { TXD "school_BC", 64, 0 }, { TXD "searchlight_BC", 64, 0 }, { TXD "spray_BC", 64, 0 },
    { TXD "tattoo_BC", 64, 0 }, { TXD "triadsCasino_BC", 64, 0 }, { TXD "triads_BC", 64, 0 }, { TXD "truck_BC", 64, 0 },
    { TXD "tshirt_BC", 64, 0 }, { TXD "waypoint_BC", 64, 0 },
    { GUN "FIST_BC", 256, 1 }, { GUN "BRASS_KNUCKLES_BC", 256, 1 }, { GUN "GOLFCLUB_BC", 256, 1 }, { GUN "NIGHTSTICK_BC", 256, 1 },
    { GUN "KNIFE_BC", 256, 1 }, { GUN "BASEBALL_BAT_BC", 256, 1 }, { GUN "SHOVEL_BC", 256, 1 }, { GUN "POOLCUE_BC", 256, 1 },
    { GUN "KATANA_BC", 256, 1 }, { GUN "CHAINSAW_BC", 256, 1 }, { GUN "DILDO1_BC", 256, 1 }, { GUN "DILDO3_BC", 256, 1 },
    { GUN "DILDO4_BC", 256, 1 }, { GUN "FLOWERS_BC", 256, 1 }, { GUN "CANE_BC", 256, 1 }, { GUN "HAND_GRENADE_BC", 256, 1 },
    { GUN "TEARGAS_BC", 256, 1 }, { GUN "MOLOTOV_BC", 256, 1 }, { GUN "SEMI_AUTO_COLT_45_BC", 256, 1 }, { GUN "SILENCED_PISTOL_BC", 256, 1 },
    { GUN "DESERT_EAGLE_BC", 256, 1 }, { GUN "PUMPSHOTGUN_BC", 256, 1 }, { GUN "SAWN_OFF_SHOTGUN_BC", 256, 1 }, { GUN "CHROMEGUN_BC", 256, 1 },
    { GUN "UZI_BC", 256, 1 }, { GUN "MP5_BC", 256, 1 }, { GUN "AK47_BC", 256, 1 }, { GUN "COLT_M4_SCOPE_BC", 256, 1 },
    { GUN "TEC9_BC", 256, 1 }, { GUN "COUNTRYSIDE_RIFLE_BC", 256, 1 }, { GUN "SNIPER_RIFLE_BC", 256, 1 }, { GUN "RPG_BC", 256, 1 },
    { GUN "HEATSEEKER_BC", 256, 1 }, { GUN "FLAMETHROWER_BC", 256, 1 }, { GUN "MINIGUN_BC", 256, 1 }, { GUN "SATCHEL_BC", 256, 1 },
    { GUN "REMOTE_BOMB_BC", 256, 1 }, { GUN "SPRAYCAN_BC", 256, 1 }, { GUN "FIRE_EXTINGUISHER_BC", 256, 1 }, { GUN "CAMERA_BC", 256, 1 },
    { GUN "NIGHTVISION_BC", 256, 1 }, { GUN "IRVISION_BC", 256, 1 }, { GUN "PARACHUTE_BC", 256, 1 },
    { LOAD "1_BC", 0, 0 }, { LOAD "5_BC", 0, 0 }, { LOAD "6_BC", 0, 0 }, { LOAD "7_BC", 0, 0 },
    { "Gameface/Content/SanAndreas/UI/Materials/T_UI_Logo_SA_BC", 1024, 1 },
};

const Game GAME = {
    .id = "gta-sa", .title = "GTA San Andreas DE", .exe = "SanAndreas.exe",
    .exe_path = "Gameface/Binaries/Win64/SanAndreas.exe", .starter = "PlayGTASanAndreas.exe", .watch = WATCH,
    .port = 27476, .max_image = 0x7000000, .world = 3000, .split_build = 17,
    .place = {
        [F_PLAYERS] = { "4C 8D 3D ?? ?? ?? ?? 49 8B CC", 3, 7, 0x53EB720 },
        [F_FOCUS] = { "0F B6 05 ?? ?? ?? ?? 41 8B F4", 3, 7, 0x522BCF6 },
        [F_RADAR] = { "48 8D 3D ?? ?? ?? ?? F6 05 ?? ?? ?? ?? 02", 3, 7, 0x542A7B0 },
        [F_SCRIPT] = { "4C 8D 0D ?? ?? ?? ?? 0F B7 3A", 3, 7, 0x51BEAE0 },
        [F_ON_MISSION] = { "8B 05 ?? ?? ?? ?? 85 C0 0F 84 ?? ?? ?? ?? 83 3C 30 01", 2, 6, 0x521C91C },
        [F_PICKUPS] = { "4C 8D 0D ?? ?? ?? ?? 49 2B D1", 3, 7, 0x521F7F0 },
        [F_TAGS] = { "48 8D 0D ?? ?? ?? ?? 48 C1 E0 04 48 03 C1 0F B6 00", 3, 7, 0x5227BB8 },
        [F_TAG_COUNT] = { "48 63 15 ?? ?? ?? ?? 48 8B C2 85 D2 74 ?? 48 8B CA", 3, 7, 0x572B408 },
        [F_HOUR] = { "0F B6 35 ?? ?? ?? ?? 4C 89 74 24 50", 3, 7, 0x521C917 },
        [F_MINUTE] = { "44 88 25 ?? ?? ?? ?? 66 44 89 25 ?? ?? ?? ??", 3, 7, 0x521C923 },
        [F_DAY] = { "C6 05 ?? ?? ?? ?? 04 E8 ?? ?? ?? ?? 0F 57 C0", 2, 7, 0x521C922 },
        [F_PED_POOL] = { "48 8B 15 ?? ?? ?? ?? 8B 42 10", 3, 7, 0x572B5A0 },
        [F_VEHICLE_POOL] = { "4C 8B 25 ?? ?? ?? ?? 0F 28 CB", 3, 7, 0x572B598 },
        [F_OBJECT_POOL] = { "48 8B 15 ?? ?? ?? ?? 49 8B C8", 3, 7, 0x572B588 },
    },
    .at = {
        .player_size = 0x1C0, .player_ped = 0, .player_wanted = 8, .player_money = 0xE8, .player_max_armour = 0x184,
        .wanted_stars = 0x2C, .wanted_stars_size = 4,
        .entity_matrix = 0x18, .matrix_pos = 0x30, .matrix_forward = 0x10,
        .entity_pos = 0x08, .entity_forward = NO, .entity_heading = 0x14, .entity_area = 0x57,
        .ped_health = 0x76C, .ped_armour = 0x774, .ped_max_health = 0x770, .ped_vehicle = 0x7C8, .ped_in_vehicle = 0x634, .in_vehicle_mask = 0x100,
        .ped_weapons = 0x7F0, .weapon_count = 13, .weapon_size = 0x28, .weapon_type = 0, .weapon_clip = 8, .weapon_total = 0xC, .ped_slot = 0xA10,
        .vehicle_health = 0x79C,
        .blip_count = 250, .blip_size = 0x30, .blip_colour = 0, .blip_entity = 4, .blip_pos = 8, .blip_icon = 0x28, .blip_flags = 0x29, .blip_kind = 0x2A,
        .blip_used = 2, .blip_waypoint = 0x40,
        .ped_size = 0xB10, .vehicle_size = 0xDB8, .object_size = 0x248,
        .pickup_count = 620, .pickup_size = 0x24, .pickup_pos = 0x14, .pickup_model = 0x1C, .pickup_type = 0x20, .pickup_flags = 0x21,
        .tag_max = 100, .tag_size = 0x10, .tag_done = 228,
    },
    .collect = COLLECT, .ncollect = sizeof COLLECT / sizeof *COLLECT,
    .pak = "Gameface/Content/Paks/pakchunk0-WindowsNoEditor.pak",
    .oodle = "Engine/Binaries/ThirdParty/Oodle/Win64/oo2core_8_win64.dll",
    .radar = "Gameface/Content/SanAndreas/Radar/", .radar_blueprint = "BP_Radar_SA",
    .art = ART_LIST, .nart = sizeof ART_LIST / sizeof *ART_LIST, .art_more = 2,
};
