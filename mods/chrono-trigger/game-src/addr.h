/* Where Chrono Trigger keeps its state: "Chrono Trigger.exe" of 2023-07-26 (Steam), found by reading its machine code.
 * Element order and flag meaning agree with ctrando (MIT); see NOTICES.md. Offsets are from the start of
 * the module in memory, which moves. Another build gets its own table. */
#define GAME_EXE "Chrono Trigger.exe"
#define GAME_DLL "libcocos2d.dll"
#define BUILD_NAME "2023-07-26"
#define EXE_STAMP 0x64CC707Fu
#define EXE_SIZE 0x00455000u
#define DLL_STAMP 0x64C092DFu
#define DLL_SIZE 0x008FE000u

/* ---- the "canvas": one object with everything a save holds, and the battle */
#define CANVAS_PTR 0x41B4C4u  /* exe */
#define SAVE_AT 0x28u         /* one block with the characters, their techs and names */
#define SAVE_N 0x19A8u
#define HERO 0x30u            /* 7 x 0x120: +0 id, +0x10 max HP, +0x14 HP, +0x18 max MP, +0x1C MP, +0x40 level, +0x98 TP still missing for the next tech */
#define HERO_N 0x120u
#define TECHS 0x1854u         /* 7 dwords, 0 to 8 */
#define NAMES 0x1908u         /* 7 std::string of 24 bytes: 16 bytes or a pointer, length +0x10, room +0x14 */
#define STORY 0x110B0u        /* 512 dwords of one byte each; the first is the story counter */
#define ROOM 0x120C0u         /* old on the world map */
#define ROOMS 669u
#define ROSTER 0x1324Cu       /* 9 dwords, the first 3 in front, 0x80 and up empty */
#define FOE_IDS 0x1463Cu      /* 8 dwords, 0xFFFF empty */
#define FIGHTERS 0x15BA0u     /* 11 x 0x80: 3 friends, 8 enemies; +3 HP, +5 max HP, +7 MP, +9 max MP (u16), +0x3F elements */
#define FIGHTER_N 0x80u
#define SHOWN 0x1A1E0u        /* 11 dwords, then one for all: the game shows this fighter's HP */
#define MONSTERS 333u

/* ---- which screen is up */
#define DIRECTOR_PTR 0x87D47Cu /* dll */
#define RUNNING_SCENE 0xACu
#define CHILDREN 0x160u        /* begin, end of an array of pointers */
#define FIELD_IMPL 0x290u
#define FIELD_MODE 0xB80u      /* 1: a battle */
#define FIELD_BATTLE 0xC00u    /* its battle layer */
#define VT_BATTLE 0x39DD54u
#define VT_FIELD 0x3A0300u
#define VT_WORLD 0x3AEA8Cu
/* menus, shops, party change, naming, saving and loading */
static const uint32_t VT_MENU[] = { 0x3B6670u, 0x3B1714u, 0x3B78ACu, 0x3B3C40u, 0x3B0A48u, 0x3B5764u, 0x3B7168u, 0x3B618Cu, 0x3B3818u };
/* logo, licence, and the title itself: leaving a game goes straight to it, with the save still in memory */
static const uint32_t VT_TITLE[] = { 0x3B7C30u, 0x3B5E4Cu, 0x3B806Cu };
