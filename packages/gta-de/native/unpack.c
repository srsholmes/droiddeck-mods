/* The unpacker that came with the player's own game, loaded into the helper only. For private tests on another machine with
 * the real files, GTADE_UNPACK names a library with `int kraken(in, n, out, size)`. */
#include "gta_de.h"
#ifdef _WIN32
#include <windows.h>
typedef long long(WINAPI *Decompress)(const void *in, long long n, void *out, long long size, int fuzz, int check, int say, void *from, long long from_n, void *fn, void *user, void *work, long long work_n, int phase);

int kraken(const uint8_t *in, int n, uint8_t *out, int size) {
    static Decompress go;
    static int tried;
    if (!tried) {
        tried = 1;
        void *f = plat_function(GAME.oodle, "OodleLZ_Decompress");
        memcpy(&go, &f, sizeof go);
        if (go) plat_log("unpacker: the game's own is loaded");
    }
    return go && go(in, n, out, size, 1, 0, 0, NULL, 0, NULL, NULL, NULL, 0, 3) == size;
}
#else
#include <dlfcn.h>
#include <stdlib.h>

int kraken(const uint8_t *in, int n, uint8_t *out, int size) {
    static int (*go)(const uint8_t *, int, uint8_t *, int);
    if (!go && getenv("GTADE_UNPACK")) {
        void *l = dlopen(getenv("GTADE_UNPACK"), RTLD_NOW), *f = l ? dlsym(l, "kraken") : NULL;
        memcpy(&go, &f, sizeof go);
    }
    return go && go(in, n, out, size) == size;
}
#endif
