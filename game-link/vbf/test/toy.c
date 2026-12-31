/* The smallest helper with an archive, for vbf.test.ts: copies at once and tells about it. */
#include "vbf.h"
#include <stdio.h>

const Helper *helper(void) {
    static const char *const topics[] = { "art", NULL }, *const watch[] = { "Toy.exe", NULL };
    static const Helper h = { .title = "Toy", .version = "1", .starter = "Toy.exe", .game = "Toy.exe", .watch = watch, .log = "toy.log",
                              .topics = topics, .calls = 100, .bytes = 100000, .top = TOP_64 };
    return &h;
}
void helper_read(const char *game_dir, const char *own_dir, int again) {
    static const VbfPiece core[] = { { "one", "a/one.bin" }, { "two", "a/two.bin" }, { "gone", "a/gone.bin" } };
    static const VbfPiece map[] = { { "map", "m/map.bin" } }, none[] = { { "map", "m/none.bin" } };
    static const VbfPack packs[] = { { "core", core, 3 }, { "map", map, 1 }, { "none", none, 1 } };
    char path[1200];
    (void)again;
    snprintf(path, sizeof path, "%s/toy.vbf", game_dir);
    vbf_setup(path, own_dir, packs, 3);
    vbf_start();
    while (!plat_quit()) {
        int link = link_poll();
        Buf b = begin();
        vbf_body(&b), set(0, &b);
        flush(link == 2);
        plat_sleep(20);
    }
}
