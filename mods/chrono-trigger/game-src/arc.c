/* Copies the pieces the page draws with out of the player's own resources.bin into the empty cache files DroidDeck put
 * here with the package, so turning the package off removes them. The gzip blocks are copied as they are; the page unpacks
 * them. Never creates a file. The archive's layout is described in docs/plan.md.
 *
 * A cache file: "DDCTPACK", u32 version, u32 file size, u32 entries, then for each entry u8 key length, key, u32 size; then
 * the pieces. The first 8 bytes are written last, so a half-written file is never taken for whole. */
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
#define PIECE_MAX (4u << 20)

/* ------------------------------------------------------------------ gzip (RFC 1951 and 1952)
 * take() to inflate() follow the unpacker in src/png.c of BelthasarProject (MIT), see NOTICES.md. */
typedef struct { const uint8_t *p, *end; uint32_t bits; int n, bad; } In;
static uint32_t take(In *s, int n) {
    while (s->n < n) {
        if (s->p >= s->end) return s->bad = 1, 0;
        s->bits |= (uint32_t)*s->p++ << s->n, s->n += 8;
    }
    uint32_t v = s->bits & ((1u << n) - 1);
    s->bits >>= n, s->n -= n;
    return v;
}
typedef struct { uint16_t count[16], symbol[288]; } Huff;
static int huff(Huff *h, const uint8_t *len, int n) {
    int at[16], left = 1;
    memset(h->count, 0, sizeof h->count);
    for (int i = 0; i < n; i++) h->count[len[i]]++;
    h->count[0] = 0;
    for (int i = 1; i < 16; i++) if ((left = left * 2 - h->count[i]) < 0) return 0;
    at[1] = 0;
    for (int i = 1; i < 15; i++) at[i + 1] = at[i] + h->count[i];
    for (int i = 0; i < n; i++) if (len[i]) h->symbol[at[len[i]]++] = (uint16_t)i;
    return 1;
}
static int symbol(In *s, const Huff *h) {
    int code = 0, first = 0, index = 0;
    for (int i = 1; i < 16; i++) {
        code |= (int)take(s, 1);
        int c = h->count[i];
        if (s->bad) return -1;
        if (code - c < first) return h->symbol[index + code - first];
        index += c, first = (first + c) << 1, code <<= 1;
    }
    return -1;
}
static int inflate(In *s, uint8_t *out, size_t cap, size_t *got) {
    static const uint16_t lb[] = { 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258 };
    static const uint8_t lx[] = { 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0 };
    static const uint16_t db[] = { 1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577 };
    static const uint8_t order[] = { 16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15 };
    size_t n = 0;
    for (int last = 0; !last;) {
        last = (int)take(s, 1);
        uint32_t type = take(s, 2);
        if (s->bad || type == 3) return 0;
        if (type == 0) {
            s->bits = 0, s->n = 0;
            if (s->end - s->p < 4) return 0;
            size_t k = s->p[0] | (size_t)s->p[1] << 8;
            s->p += 4;
            if ((size_t)(s->end - s->p) < k || cap - n < k) return 0;
            memcpy(out + n, s->p, k), n += k, s->p += k;
            continue;
        }
        Huff lit, dist;
        uint8_t len[320] = { 0 };
        if (type == 1) {
            for (int i = 0; i < 288; i++) len[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8;
            huff(&lit, len, 288);
            memset(len, 5, 30);
            huff(&dist, len, 30);
        } else {
            int nl = (int)take(s, 5) + 257, nd = (int)take(s, 5) + 1, nc = (int)take(s, 4) + 4, i = 0;
            if (nl > 286 || nd > 30) return 0;
            for (int k = 0; k < nc; k++) len[order[k]] = (uint8_t)take(s, 3);
            if (!huff(&lit, len, 19)) return 0;
            memset(len, 0, 19);
            uint8_t all[320] = { 0 };
            while (i < nl + nd) {
                int y = symbol(s, &lit);
                if (y < 0 || s->bad) return 0;
                if (y < 16) { all[i++] = (uint8_t)y; continue; }
                if (y == 16 && !i) return 0;
                uint8_t v = y == 16 ? all[i - 1] : 0;
                int k = y == 16 ? 3 + (int)take(s, 2) : y == 17 ? 3 + (int)take(s, 3) : 11 + (int)take(s, 7);
                if (i + k > nl + nd) return 0;
                while (k--) all[i++] = v;
            }
            if (!huff(&lit, all, nl) || !huff(&dist, all + nl, nd)) return 0;
        }
        for (;;) {
            int y = symbol(s, &lit);
            if (y < 0 || s->bad) return 0;
            if (y == 256) break;
            if (y < 256) { if (n == cap) return 0; out[n++] = (uint8_t)y; continue; }
            if ((y -= 257) > 28) return 0;
            size_t k = lb[y] + take(s, lx[y]);
            int d = symbol(s, &dist);
            if (d < 0 || d > 29) return 0;
            size_t back = db[d] + (size_t)take(s, d < 4 ? 0 : d / 2 - 1);
            if (s->bad || back > n || cap - n < k) return 0;
            for (; k; k--, n++) out[n] = out[n - back];
        }
    }
    *got = n;
    return 1;
}
int gunzip(const uint8_t *in, size_t n, uint8_t *out, size_t want) {
    size_t at = 10, got = 0;
    if (n < 18 || in[0] != 31 || in[1] != 139 || in[2] != 8) return 0;
    if (in[3] & 4) at += 2 + (in[10] | (size_t)in[11] << 8);
    for (int f = 8; f <= 16; f *= 2) if (in[3] & f) { while (at < n && in[at]) at++; at++; }
    if (in[3] & 2) at += 2;
    if (at >= n) return 0;
    In s = { in + at, in + n, 0, 0, 0 };
    return inflate(&s, out, want, &got) && got == want;
}

/* ------------------------------------------------------------------ what is copied */
typedef struct { char key[12], path[64]; } Entry;
#define MSG(n) "Localize/en/msg/" n ".txt"
#define TABLE(n) "Game/common/" n "Table.dat"
static const Entry CORE[] = {
    { "monster", MSG("monster") }, { "item", MSG("item") }, { "tech", MSG("tech") }, { "map", MSG("map") },
    { "gain", TABLE("MonsterGain") }, { "rooms", TABLE("MapMsgData") }, { "chestat", "Game/common/TakaraOffsetTbl.dat" }, { "chests", "Game/common/TakaraDataTbl.dat" },
    { "techbase", TABLE("TechnicBaseData") }, { "techwho", TABLE("TechnicMember") }, { "techneed", "Game/battle/tblb/TechConbiObtainTbl.dat" },
    { "techmp", TABLE("TechnicMp") }, { "techhit", TABLE("TechnicData0") }, { "techaim", TABLE("TechnicData1") },
    { "face", "Extension/face.png" }, { "clock", "Extension/background.png" }, { "window", "Extension/menu_win.png" }, { "element", "Extension/atricon.png" },
    { "brass", "Extension/obi_l.png" }, { "pendulum", "titleclock.png" }, { "logo", "titlelogo.png" } };
static const Entry FIGURES[] = {
    { "0", "illust/gr_000.png" }, { "2", "illust/gr_001.png" }, { "1", "illust/gr_002.png" }, { "4", "illust/gr_003.png" },
    { "3", "illust/gr_004.png" }, { "5", "illust/gr_005.png" }, { "6", "illust/gr_006.png" } };
static const Entry PAINTINGS[] = { { "night", "illust/gr_009.png" }, { "camp", "illust/gr_015.png" } };
#define FIRST_MONSTER 263 /* monster n is character 263 + n */
#define NMONSTERS 333
#define MAX_ENTRIES (2 * NMONSTERS)
#define SHARE 64 /* monsters in one pack, so the page loads 2 MB for a fight and not 11 */
static const char *const PACK[] = { "core", "figures", "paintings", "monsters0", "monsters1", "monsters2", "monsters3", "monsters4", "monsters5" };
#define NPACKS 9

static char game_dir[900], cache_dir[900];
static volatile int state, ready[NPACKS];

void art_body(Buf *b) {
    static const char *const word[] = { "waiting", "copying", "ready", "failed" };
    put(b, "\"state\":\"%s\",\"ready\":[", word[state]);
    int n = 0;
    for (int i = 0; i < NPACKS; i++)
        if (ready[i]) put(b, "%s\"%s\"", n++ ? "," : "", PACK[i]);
    put(b, "]");
}

static uint32_t u32(const uint8_t *p) { return p[0] | (uint32_t)p[1] << 8 | (uint32_t)p[2] << 16 | (uint32_t)p[3] << 24; }
static uint32_t b32(const uint8_t *p) { return p[3] | (uint32_t)p[2] << 8 | (uint32_t)p[1] << 16 | (uint32_t)p[0] << 24; }
static void w32(uint8_t *p, uint32_t v) { for (int i = 0; i < 4; i++) p[i] = (uint8_t)(v >> 8 * i); }

/* ------------------------------------------------------------------ the archive */
typedef struct { File f; uint64_t size; uint8_t *dir; uint32_t len, n; } Archive;

/* every piece is masked with a number row that starts at its own offset */
static int piece(const Archive *a, uint32_t at, uint8_t *b, uint32_t n) {
    if ((uint64_t)at + n > a->size || !f_seek(a->f, at)) return 0;
    for (uint32_t i = 0; i < n; i += 1u << 18) { /* in parts, so the game's own reading is never far behind ours */
        uint32_t k = n - i < 1u << 18 ? n - i : 1u << 18;
        if (!f_read(a->f, b + i, k)) return 0;
        plat_sleep(4);
    }
    uint32_t s = 0x19000000u + at;
    for (uint32_t i = 0; i < n; i++) s = s * 0x41C64E6Du + 12345u, b[i] ^= (uint8_t)(s >> 24);
    return 1;
}
static void arc_close(Archive *a) { if (a->f) f_close(a->f); free(a->dir); a->f = NULL, a->dir = NULL; }
static int arc_open(Archive *a) {
    char path[1024];
    uint8_t h[16];
    memset(a, 0, sizeof *a);
    snprintf(path, sizeof path, "%s/resources.bin", game_dir);
    if (!(a->f = f_open(path, 0))) { plat_log("art: resources.bin not found"); return 0; }
    a->size = f_size(a->f);
    if (!piece(a, 0, h, 16) || memcmp(h, "ARC1", 4)) { plat_log("art: resources.bin has another layout"); return 0; }
    uint32_t at = u32(h + 8), n = u32(h + 12);
    if (n < 24 || n > PIECE_MAX) return 0;
    uint8_t *z = malloc(n);
    int good = z && piece(a, at, z, n);
    if (good) {
        a->len = b32(z);
        good = a->len >= 16 && a->len < 32u << 20 && (a->dir = malloc(a->len + 1)) && gunzip(z + 4, n - 4, a->dir, a->len);
    }
    free(z);
    if (!good) { plat_log("art: the list in resources.bin could not be read"); return 0; }
    a->dir[a->len] = 0;
    a->n = u32(a->dir);
    return a->n <= (a->len - 4) / 12;
}
static int arc_find(const Archive *a, const char *path, uint32_t *at, uint32_t *n) {
    for (uint32_t i = 0; i < a->n; i++) {
        const uint8_t *e = a->dir + 4 + 12 * i;
        uint32_t name = u32(e);
        if (name >= a->len || strcmp((const char *)a->dir + name, path)) continue;
        *at = u32(e + 4), *n = u32(e + 8);
        return *n > 22 && *n < PIECE_MAX && (uint64_t)*at + *n <= a->size;
    }
    return 0;
}

/* ------------------------------------------------------------------ the cache */
static File cache_open(const char *name, int write) {
    char path[1024];
    snprintf(path, sizeof path, "%s/%s.bin", cache_dir, name);
    return f_open(path, write);
}
static int whole(const char *name) {
    uint8_t h[16];
    File f = cache_open(name, 0);
    if (!f) return 0;
    int good = f_read(f, h, 16) && !memcmp(h, "DDCTPACK", 8) && u32(h + 8) == VERSION && u32(h + 12) == f_size(f);
    f_close(f);
    return good;
}
/* Fills one cache file. Pieces the archive does not have are left out; `quiet` does not say which. */
static int fill(const Archive *a, const char *name, const Entry *e, int count, int quiet) {
    static uint8_t head[MAX_ENTRIES * 20 + 20];
    static struct { uint32_t at, n; } pc[MAX_ENTRIES];
    uint32_t n = 20, total = 0, found = 0, most = 0;
    for (int i = 0; i < count; i++) {
        if (!arc_find(a, e[i].path, &pc[i].at, &pc[i].n)) { pc[i].n = 0; if (!quiet) plat_log("art: no %s", e[i].path); continue; }
        uint32_t k = (uint32_t)strlen(e[i].key);
        head[n++] = (uint8_t)k;
        memcpy(head + n, e[i].key, k), n += k;
        w32(head + n, pc[i].n - 4), n += 4;
        total += pc[i].n - 4, found++;
        if (pc[i].n > most) most = pc[i].n;
    }
    uint8_t *b = found ? malloc(most) : NULL;
    if (!b) return 0;
    memset(head, 0, 8);
    w32(head + 8, VERSION), w32(head + 12, n + total), w32(head + 16, found);
    File f = cache_open(name, 1);
    if (!f) { plat_log("art: the package's file %s.bin is missing", name); free(b); return 0; }
    int good = f_cut(f) && f_write(f, head, n);
    for (int i = 0; good && i < count; i++)
        if (pc[i].n) good = piece(a, pc[i].at, b, pc[i].n) && f_write(f, b + 4, pc[i].n - 4);
    good = good && f_seek(f, 0) && f_write(f, "DDCTPACK", 8);
    f_close(f);
    free(b);
    return good;
}

static void copy_all(void) {
    static Entry monster[MAX_ENTRIES];
    struct { const Entry *e; int n; } list[NPACKS] = {
        { CORE, sizeof CORE / sizeof *CORE }, { FIGURES, sizeof FIGURES / sizeof *FIGURES }, { PAINTINGS, sizeof PAINTINGS / sizeof *PAINTINGS } };
    for (int i = 3; i < NPACKS; i++) {
        int from = (i - 3) * SHARE, n = NMONSTERS - from < SHARE ? NMONSTERS - from : SHARE;
        list[i].e = monster + 2 * from, list[i].n = 2 * n;
    }
    Archive a;
    int good = 1;
    uint32_t t0 = plat_ms();
    for (int i = 0; i < NMONSTERS; i++) {
        Entry *p = &monster[2 * i], *c = p + 1;
        snprintf(p->key, sizeof p->key, "p%d", i), snprintf(p->path, sizeof p->path, "Game/chara/png/c%03d_0.png", FIRST_MONSTER + i);
        snprintf(c->key, sizeof c->key, "c%d", i), snprintf(c->path, sizeof c->path, "Game/chara/cell/c%03d.cel", FIRST_MONSTER + i);
    }
    if (arc_open(&a)) for (int i = 0; i < NPACKS; i++) { if (!ready[i]) good &= ready[i] = fill(&a, PACK[i], list[i].e, list[i].n, i >= 3); }
    else good = 0;
    arc_close(&a);
    plat_log("art: %s after %u ms", good ? "copied" : "not everything could be copied", plat_ms() - t0);
    state = good ? 2 : 3;
}

void art_setup(const char *game, const char *cache) {
    snprintf(game_dir, sizeof game_dir, "%s", game);
    snprintf(cache_dir, sizeof cache_dir, "%s", cache);
    int n = 0;
    for (int i = 0; i < NPACKS; i++) n += ready[i] = whole(PACK[i]);
    if (n == NPACKS) state = 2; /* filled on an earlier day */
}
void art_start(void) {
    if (state) return;
    state = 1;
    if (!plat_thread(copy_all)) state = 3;
}
