/* Copies the pieces the page draws with out of the player's own data/FFX_Data.vbf and FFX2_Data.vbf
 * into the empty cache files DroidDeck put here with the package, so turning the package off removes
 * them. The zlib blocks are copied as they are; the page unpacks them. Never creates a file.
 * Archive layout: GameFont.java of RetroWave64's Recomp (MIT), see NOTICES.md.
 *
 * A cache file: "DDFFXART", u32 version, u32 file size, u32 entries, then for each entry
 * u8 key length, key, u32 unpacked size, u32 blocks, u16 stored size of each block (0 = 65536);
 * then all blocks. The first 8 bytes are written last, so a half-written file is never taken for whole. */
#define _FILE_OFFSET_BITS 64
#include "core.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#ifdef _WIN32
#include <windows.h>
typedef HANDLE File;
static File f_open(const char *path, int write) {
    wchar_t w[1024];
    if (!MultiByteToWideChar(CP_UTF8, 0, path, -1, w, 1024)) return NULL;
    /* shared with everybody: the game must never find its archive locked */
    File f = CreateFileW(w, GENERIC_READ | (write ? GENERIC_WRITE : 0), FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL,
                         OPEN_EXISTING, 0, NULL);
    return f == INVALID_HANDLE_VALUE ? NULL : f;
}
static int f_seek(File f, uint64_t at) { LARGE_INTEGER l; l.QuadPart = (LONGLONG)at; return SetFilePointerEx(f, l, NULL, FILE_BEGIN); }
static int f_read(File f, void *b, uint32_t n) { DWORD k; return ReadFile(f, b, n, &k, NULL) && k == n; }
static int f_write(File f, const void *b, uint32_t n) { DWORD k; return WriteFile(f, b, n, &k, NULL) && k == n; }
static uint64_t f_size(File f) { LARGE_INTEGER l; return GetFileSizeEx(f, &l) ? (uint64_t)l.QuadPart : 0; }
static int f_cut(File f) { return f_seek(f, 0) && SetEndOfFile(f); }
static void f_close(File f) { CloseHandle(f); }
#else
#include <sys/stat.h>
#include <unistd.h>
typedef FILE *File;
static File f_open(const char *path, int write) { return fopen(path, write ? "r+b" : "rb"); }
static int f_seek(File f, uint64_t at) { return !fseeko(f, (off_t)at, SEEK_SET); }
static int f_read(File f, void *b, uint32_t n) { return fread(b, 1, n, f) == n; }
static int f_write(File f, const void *b, uint32_t n) { return fwrite(b, 1, n, f) == n; }
static uint64_t f_size(File f) { struct stat s; return fstat(fileno(f), &s) ? 0 : (uint64_t)s.st_size; }
static int f_cut(File f) { return !ftruncate(fileno(f), 0) && f_seek(f, 0); }
static void f_close(File f) { fclose(f); }
#endif

#define VERSION 1u
#define PS3 "ffx_data/gamedata/ps3data/"
#define WORDS "ffx_ps2/ffx/master/new_uspc/battle/kernel/"
#define DATA "ffx_ps2/ffx/master/jppc/battle/kernel/"
#define PLACE(room, n) PS3 "map/" room "/2d/tex/d3d11/" n "_512_448_0.dds.phyre"

typedef struct { const char *key, *path; } Entry;
static const Entry CORE[] = {
    { "battle", PS3 "menu_us/d3d11/battle.dds.phyre" }, { "icon", PS3 "menu_us/d3d11/icon.dds.phyre" },
    { "faces", PS3 "menu/d3d11/face_ply.dds.phyre" }, { "aeons", PS3 "menu/d3d11/face_smn.dds.phyre" },
    { "bars", PS3 "menu/d3d11/menu_new.dds.phyre" }, { "water", PS3 "menu/d3d11/ffx_bg.dds.phyre" },
    { "font0", PS3 "menu_us/base_ftc/d3d11/font_0_0.dds.phyre" }, { "font1", PS3 "menu_us/base_ftc/d3d11/font_0_1.dds.phyre" },
    { "widths", "ffx_ps2/ffx/master/uspc/menu/base.ftc" }, { "item", WORDS "item.bin" }, { "key", WORDS "important.bin" },
    { "monster1", WORDS "monster1.bin" }, { "monster2", WORDS "monster2.bin" }, { "monster3", WORDS "monster3.bin" },
    { "treasure", DATA "takara.bin" }, { "find", DATA "buki_get.bin" }, { NULL, NULL } };
/* One painted place a file: the page loads only the one it shows. */
static const Entry PLACES[] = {
    { "besaid", PLACE("bsvr/bsvr06", "0_0") }, { "kilika", PLACE("klyt/klyt06", "0_0") }, { "luca", PLACE("luca/luca04", "0_0") },
    { "moonflow", PLACE("genk/genk06", "0_0") }, { "guado", PLACE("ikai/ikai00", "0_0") }, { "farplane", PLACE("ikai/ikai07", "0_0") },
    { "thunder", PLACE("kami/kami01", "0_0") }, { "woods", PLACE("mcfr/mcfr05", "0_0") }, { "glade", PLACE("mcfr/mcfr07", "0_0") },
    { "macalania", PLACE("mcyt/mcyt03", "0_0") }, { "bevelle", PLACE("bvyt/bvyt06", "0_0") }, { "calm", PLACE("nagi/nagi07", "0_0") },
    { "gagazet", PLACE("mtgz/mtgz03", "1_0") }, { "zanarkand", PLACE("zkrn/zkrn03", "0_0") }, { "ruins", PLACE("zkrn/zkrn06", "0_0") },
    { "dream", PLACE("znkd/znkd00", "0_0") } };
#define NPLACES (sizeof PLACES / sizeof *PLACES)
#define NPACKS (NPLACES + 2)
#define NFACES 192

static char game_dir[900], cache_dir[900];
static volatile int state, ready[NPACKS];
static const char *pack_name(size_t i) { return i == 0 ? "core" : i == 1 ? "fiends" : PLACES[i - 2].key; }

void art_body(Buf *b) {
    static const char *const word[] = { "waiting", "copying", "ready", "failed" };
    put(b, "\"state\":\"%s\",\"ready\":[", word[state]);
    int n = 0;
    for (size_t i = 0; i < NPACKS; i++)
        if (ready[i]) put(b, "%s\"%s\"", n++ ? "," : "", pack_name(i));
    put(b, "]");
}

static uint32_t u16(const uint8_t *p) { return p[0] | (uint32_t)p[1] << 8; }
static uint32_t u32(const uint8_t *p) { return u16(p) | u16(p + 2) << 16; }
static uint64_t u64(const uint8_t *p) { return u32(p) | (uint64_t)u32(p + 4) << 32; }
static void w32(uint8_t *p, uint32_t v) { for (int i = 0; i < 4; i++) p[i] = (uint8_t)(v >> 8 * i); }

typedef struct { File f; uint8_t *head; uint32_t len, n, entries, names, blocks; uint64_t size; } Vbf;

static int vbf_open(Vbf *v, const char *name) {
    char path[1024];
    uint8_t h[16];
    memset(v, 0, sizeof *v);
    snprintf(path, sizeof path, "%s/data/%s", game_dir, name);
    if (!(v->f = f_open(path, 0))) { plat_log("art: %s not found", name); return 0; }
    v->size = f_size(v->f);
    if (!f_read(v->f, h, 16) || memcmp(h, "SRYK", 4)) return 0;
    v->len = u32(h + 4);
    uint64_t n = u64(h + 8);
    if (v->len < 64 || v->len > 64u << 20 || v->len > v->size || n > v->len / 48) return 0;
    v->n = (uint32_t)n;
    if (!(v->head = malloc(v->len + 1))) return 0;
    /* in pieces, so the game's own reading is never far behind ours */
    f_seek(v->f, 0);
    for (uint32_t at = 0; at < v->len; at += 1u << 18) {
        uint32_t k = v->len - at < 1u << 18 ? v->len - at : 1u << 18;
        if (!f_read(v->f, v->head + at, k)) return 0;
        plat_sleep(5);
    }
    v->head[v->len] = 0;
    v->entries = 16 + 16 * v->n;
    if (v->entries + 32ull * v->n + 4 > v->len) return 0;
    uint32_t names = u32(v->head + v->entries + 32 * v->n);
    v->names = v->entries + 32 * v->n + 4;
    v->blocks = v->names - 4 + names;
    return names >= 4 && (uint64_t)v->names - 4 + names <= v->len;
}
static void vbf_close(Vbf *v) { if (v->f) f_close(v->f); free(v->head); v->f = NULL; v->head = NULL; }

typedef struct { uint32_t block, size, blocks; uint64_t at; } Piece;

static int vbf_find(const Vbf *v, const char *path, Piece *p) {
    size_t want = strlen(path);
    for (uint32_t i = 0; i < v->n; i++) {
        const uint8_t *e = v->head + v->entries + 32 * i;
        uint64_t no = u64(e + 24), at = v->names + no;
        if (at + want >= v->blocks || v->head[at + want] || memcmp(v->head + at, path, want)) continue;
        uint64_t size = u64(e + 8);
        p->block = u32(e), p->at = u64(e + 16), p->size = (uint32_t)size, p->blocks = (uint32_t)((size + 65535) >> 16);
        return size && size < 16u << 20 && v->blocks + 2ull * (p->block + (uint64_t)p->blocks) <= v->len;
    }
    return 0;
}
static uint32_t stored(const Vbf *v, uint32_t block) { uint32_t k = u16(v->head + v->blocks + 2 * block); return k ? k : 65536; }

static File cache_open(const char *name, int write) {
    char path[1024];
    snprintf(path, sizeof path, "%s/%s.bin", cache_dir, name);
    return f_open(path, write);
}

static int whole(const char *name) {
    uint8_t h[16];
    File f = cache_open(name, 0);
    if (!f) return 0;
    int good = f_read(f, h, 16) && !memcmp(h, "DDFFXART", 8) && u32(h + 8) == VERSION && u32(h + 12) == f_size(f);
    f_close(f);
    return good;
}

/* Fills one cache file. Pieces the archive does not have are left out. */
static int fill(const Vbf *v, const char *name, const Entry *e, int count) {
    static uint8_t head[1 << 17], block[65536];
    static Piece pc[NFACES];
    uint32_t n = 20, total = 0, found = 0;
    for (int i = 0; i < count; i++) {
        size_t k = strlen(e[i].key);
        pc[i].size = 0;
        if (!vbf_find(v, e[i].path, &pc[i])) { pc[i].size = 0; plat_log("art: no %s", e[i].key); continue; }
        if (n + 9 + k + 2 * pc[i].blocks > sizeof head) return 0;
        head[n++] = (uint8_t)k;
        memcpy(head + n, e[i].key, k), n += (uint32_t)k;
        w32(head + n, pc[i].size), w32(head + n + 4, pc[i].blocks), n += 8;
        for (uint32_t b = 0; b < pc[i].blocks; b++) {
            uint32_t s = stored(v, pc[i].block + b);
            head[n++] = (uint8_t)s, head[n++] = (uint8_t)(s >> 8);
            total += s;
        }
        found++;
    }
    if (!found) return 0;
    memset(head, 0, 8);
    w32(head + 8, VERSION), w32(head + 12, n + total), w32(head + 16, found);
    File f = cache_open(name, 1);
    if (!f) { plat_log("art: the package's file %s.bin is missing", name); return 0; }
    int good = f_cut(f) && f_write(f, head, n);
    for (int i = 0; good && i < count; i++) {
        if (!pc[i].size) continue;
        good = f_seek(v->f, pc[i].at);
        for (uint32_t b = 0; good && b < pc[i].blocks; b++) {
            uint32_t s = stored(v, pc[i].block + b);
            good = f_read(v->f, block, s) && f_write(f, block, s);
            plat_sleep(8); /* at most about 8 MB a second: the game reads this archive too */
        }
    }
    good = good && f_seek(f, 0) && f_write(f, "DDFFXART", 8);
    f_close(f);
    return good;
}

static void copy_all(void) {
    Vbf v;
    int missing = 0, good = 1;
    for (size_t i = 0; i < NPACKS; i++) missing += !(ready[i] = whole(pack_name(i)));
    if (!missing) { plat_log("art: cache is complete"); state = 2; return; }
    uint32_t t0 = plat_ms();
    if (vbf_open(&v, "FFX_Data.vbf")) {
        int n = 0;
        while (CORE[n].key) n++;
        if (!ready[0]) good &= ready[0] = fill(&v, "core", CORE, n);
        for (size_t i = 0; i < NPLACES; i++)
            if (!ready[i + 2]) good &= ready[i + 2] = fill(&v, PLACES[i].key, &PLACES[i], 1);
    } else good = 0;
    vbf_close(&v);
    /* FFX-2's archive holds painted portraits of the fiends both games share */
    if (!ready[1] && vbf_open(&v, "FFX2_Data.vbf")) {
        static char key[NFACES][8], path[NFACES][96];
        static Entry e[NFACES];
        for (int i = 0; i < NFACES; i++) {
            snprintf(key[i], sizeof key[i], "%d", i);
            snprintf(path[i], sizeof path[i], "ffx-2_data/gamedata/ps3data/menu/face_data/d3d11/mface_%03d.dds.phyre", i);
            e[i].key = key[i], e[i].path = path[i];
        }
        ready[1] = fill(&v, "fiends", e, NFACES);
        vbf_close(&v);
    } else if (!ready[1]) vbf_close(&v);
    good &= ready[1];
    plat_log("art: %s after %u ms", good ? "copied" : "not everything could be copied", plat_ms() - t0);
    state = good ? 2 : 3;
}

void art_setup(const char *game, const char *cache) {
    snprintf(game_dir, sizeof game_dir, "%s", game);
    snprintf(cache_dir, sizeof cache_dir, "%s", cache);
}
void art_start(void) {
    if (state) return;
    state = 1;
    if (!plat_thread(copy_all)) state = 3;
}
