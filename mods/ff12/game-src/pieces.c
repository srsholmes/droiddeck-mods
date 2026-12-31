/* The files of FFXII_TZA.vbf the page reads names, maps and boards from. Which file holds what was worked out by
 * Cybranfox: data/Recipe.java of the FFXII Thor Companion (MIT), see NOTICES.md. The copying is game-link/vbf. */
#include "core.h"
#include "vbf.h"
#include <stdio.h>

#define PS2 "ps2data/image/ff12/"
#define WORLD PS2 "myoshiok/us/worldmap/menumap_"
#define QUEST PS2 "myoshiok/us/quest/"
#define TABLE PS2 "test_battle/us/binaryfile/"
#define BOARD(n) PS2 "test_battle/in/binaryfile/board_" n ".bin"

static const VbfPiece CORE[] = {
    { "font", "gamedata/d3d11/artdata/font/us/font00.dat" }, { "nav", PS2 "in/bin/navimapdata.bin" },
    { "quest", QUEST "menuquest.dat" }, { "questtext", QUEST "menuquest01.bin" }, { "questtitle", TABLE "questtitle.bin" },
    { "symbols", PS2 "myoshiok/us/tm2_menu/loca_8_c.tm2" }, { "hints", WORLD "common.bin" }, { "guide", WORLD "guide00.bin" },
    { "location", WORLD "location.bin" }, { "battle", TABLE "battle_pack.bin" }, { "command", TABLE "menu_command.bin" },
    { "exits", TABLE "menu_mapname.bin" }, { "gates", PS2 "us/bin/mapjumpgroupflagrom.bin" }, { "people", PS2 "us/bin/npcdic.bin" },
    { "areas", PS2 "us/bin/planmapname.bin" }, { "board1", BOARD("1") }, { "board2", BOARD("2") }, { "board3", BOARD("3") },
    { "board4", BOARD("4") }, { "board5", BOARD("5") }, { "board6", BOARD("6") }, { "board7", BOARD("7") }, { "board8", BOARD("8") },
    { "board9", BOARD("9") }, { "board10", BOARD("10") }, { "board11", BOARD("11") }, { "board12", BOARD("12") } };
/* One region a file, "map00" to "map63", because the page shows one at a time. The game has 49. */
#define REGIONS 64

void pieces_setup(const char *game_dir, const char *own_dir) {
    static char name[REGIONS][8], path[REGIONS][80], archive[1100], cache[1100];
    static VbfPiece region[REGIONS];
    static VbfPack pack[REGIONS + 1];
    pack[0] = (VbfPack){ "core", CORE, sizeof CORE / sizeof *CORE };
    for (int i = 0; i < REGIONS; i++) {
        snprintf(name[i], sizeof name[i], "map%02d", i);
        snprintf(path[i], sizeof path[i], WORLD "sub%02d.bin", i);
        region[i] = (VbfPiece){ "map", path[i] };
        pack[i + 1] = (VbfPack){ name[i], &region[i], 1 };
    }
    snprintf(archive, sizeof archive, "%s/../FFXII_TZA.vbf", game_dir); /* the program is in x64, the archive above it */
    snprintf(cache, sizeof cache, "%s/cache", own_dir);
    vbf_setup(archive, cache, pack, REGIONS + 1);
}
