/* Archive layout: GameFont.java of RetroWave64's Recomp (MIT), and VbfIndex.java of Cybranfox's FFXII Thor Companion
 * (MIT). A mod that uses this names both in its NOTICES.md.
 *
 * "SRYK", u32 length of the head, u64 files, 16 bytes a file (MD5 of its name), 32 bytes a file: u32 first block, u32 -,
 * u64 size, u64 offset, u64 name; u32 length of the names with itself, names, then u16 stored size of every block
 * (0 = 65536). A block holds 65536 bytes unpacked; one that is stored as large as it is was not packed.
 *
 * A cache file: "DDBLOCKS", u32 version, u32 file size, u32 mark of the archive, u32 pieces, then for each piece
 * u8 key length, key, u32 unpacked size, u32 blocks, u16 stored size of each block; then all blocks. The first 8 bytes
 * are written last, so a half-written file is never taken for whole. A pack the archive has nothing of has 0 pieces. */
#define _FILE_OFFSET_BITS 64
#include "vbf.h"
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
static int f_settle(File f) { return FlushFileBuffers(f) != 0; }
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
static int f_settle(File f) { return !fflush(f) && !fsync(fileno(f)); }
static void f_close(File f) { fclose(f); }
#endif

#define VERSION 1u
#define HEAD 24u
#define MAX_PACKS 128
#define MAX_PIECES 256
#define MAX_PIECE (16u << 20) /* unpacked; the page has no use for anything larger */

static char archive_path[1024], cache_dir[1000];
static const VbfPack *packs;
static int npacks;
static volatile int state, ready[MAX_PACKS], missing[MAX_PIECES];
enum { WAITING, COPYING, READY, FAILED };

void vbf_body(Buf *b) {
    static const char *const word[] = { "waiting", "copying", "ready", "failed" };
    int n = 0, now = state;
    put(b, "\"state\":\"%s\",\"ready\":[", word[now]);
    for (int i = 0; i < npacks; i++) if (ready[i]) put(b, "%s\"%s\"", n++ ? "," : "", packs[i].name);
    put(b, "],\"missing\":[");
    n = 0;
    if (now >= READY && npacks)
        for (int i = 0; i < packs[0].count; i++) if (missing[i]) put(b, "%s\"%s\"", n++ ? "," : "", packs[0].pieces[i].key);
    put(b, "]");
}

static void w32(uint8_t *p, uint32_t v) { for (int i = 0; i < 4; i++) p[i] = (uint8_t)(v >> 8 * i); }

typedef struct { File f; uint8_t *head; uint32_t len, n, entries, names, blocks, mark; uint64_t size; } Vbf;

/* only the first and the last 16 bytes (a checksum of the head, in the archives seen so far): enough to know whether it
 * is still the archive the cache was made from */
static int vbf_open(Vbf *v) {
    uint8_t h[16], end[16];
    memset(v, 0, sizeof *v);
    if (!(v->f = f_open(archive_path, 0))) { plat_log("art: the archive was not found"); return 0; }
    v->size = f_size(v->f);
    if (!f_read(v->f, h, 16) || memcmp(h, "SRYK", 4)) { plat_log("art: this is no archive we know"); return 0; }
    v->len = g32(h + 4);
    uint64_t n = g64(h + 8);
    if (v->len < 64 || v->len > 64u << 20 || v->len > v->size || n > v->len / 48) { plat_log("art: the archive's head makes no sense"); return 0; }
    v->n = (uint32_t)n;
    if (!f_seek(v->f, v->size - 16) || !f_read(v->f, end, 16)) { plat_log("art: the archive's end could not be read"); return 0; }
    v->mark = v->len ^ v->n << 8 ^ (uint32_t)v->size ^ (uint32_t)(v->size >> 32) << 16;
    for (int i = 0; i < 16; i++) v->mark = (v->mark ^ end[i]) * 16777619u;
    return 1;
}
static int vbf_directory(Vbf *v) {
    if (!(v->head = malloc((size_t)v->len + 1)) || !f_seek(v->f, 0)) return 0;
    /* in pieces, so the game's own reading is never far behind ours */
    for (uint32_t at = 0; at < v->len; at += 1u << 18) {
        uint32_t k = v->len - at < 1u << 18 ? v->len - at : 1u << 18;
        if (!f_read(v->f, v->head + at, k)) return 0;
        plat_sleep(5);
    }
    v->head[v->len] = 0;
    v->entries = 16 + 16 * v->n;
    if (v->entries + 32ull * v->n + 4 > v->len) return 0;
    uint32_t names = g32(v->head + v->entries + 32 * v->n);
    v->names = v->entries + 32 * v->n + 4;
    if (names < 4 || (uint64_t)v->names - 4 + names > v->len) return 0;
    v->blocks = v->names - 4 + names;
    return 1;
}
static void vbf_close(Vbf *v) { if (v->f) f_close(v->f); free(v->head); v->f = NULL; v->head = NULL; }

typedef struct { uint32_t block, size, blocks; uint64_t at; } Piece;

static uint32_t stored(const Vbf *v, uint32_t block) { uint32_t k = g16(v->head + v->blocks + 2 * block); return k ? k : 65536; }
static int vbf_find(const Vbf *v, const char *path, Piece *p) {
    size_t want = strlen(path);
    for (uint32_t i = 0; i < v->n; i++) {
        const uint8_t *e = v->head + v->entries + 32 * i;
        uint64_t no = g64(e + 24), at = v->names + no;
        if (no >= v->len || at + want >= v->blocks || v->head[at + want] || memcmp(v->head + at, path, want)) continue;
        uint64_t size = g64(e + 8), sum = 0;
        if (!size || size > MAX_PIECE) return 0;
        p->block = g32(e), p->at = g64(e + 16), p->size = (uint32_t)size, p->blocks = (uint32_t)((size + 65535) >> 16);
        if (v->blocks + 2ull * (p->block + (uint64_t)p->blocks) > v->len) return 0;
        for (uint32_t b = 0; b < p->blocks; b++) sum += stored(v, p->block + b);
        return p->at < v->size && sum <= v->size - p->at;
    }
    return 0;
}

static File cache_open(const char *name, int write) {
    char path[1200];
    snprintf(path, sizeof path, "%s/%s.bin", cache_dir, name);
    return f_open(path, write);
}

/* 1 whole, 2 whole and there is something in it */
static int whole(int pack, uint32_t mark) {
    uint8_t h[HEAD];
    File f = cache_open(packs[pack].name, 0);
    if (!f) return 0;
    int good = f_read(f, h, HEAD) && !memcmp(h, "DDBLOCKS", 8) && g32(h + 8) == VERSION && g32(h + 12) == f_size(f) && g32(h + 16) == mark;
    f_close(f);
    return good ? g32(h + 20) ? 2 : 1 : 0;
}

/* Fills one cache file. Pieces the archive does not have are left out. */
static int fill(const Vbf *v, int pack) {
    static uint8_t head[1 << 17], block[65536];
    static Piece pc[MAX_PIECES];
    const VbfPiece *want = packs[pack].pieces;
    int count = packs[pack].count < MAX_PIECES ? packs[pack].count : MAX_PIECES;
    uint32_t n = HEAD, total = 0, found = 0;
    for (int i = 0; i < count; i++) {
        size_t k = strlen(want[i].key);
        if (!vbf_find(v, want[i].path, &pc[i])) { pc[i].size = 0; if (!pack) plat_log("art: the archive has no %s", want[i].key); continue; }
        if (k > 255 || n + 9 + k + 2 * pc[i].blocks > sizeof head) return 0;
        head[n++] = (uint8_t)k;
        memcpy(head + n, want[i].key, k), n += (uint32_t)k;
        w32(head + n, pc[i].size), w32(head + n + 4, pc[i].blocks), n += 8;
        for (uint32_t b = 0; b < pc[i].blocks; b++) {
            uint32_t s = stored(v, pc[i].block + b);
            head[n++] = (uint8_t)s, head[n++] = (uint8_t)(s >> 8);
            total += s;
        }
        found++;
    }
    memset(head, 0, 8);
    w32(head + 8, VERSION), w32(head + 12, n + total), w32(head + 16, v->mark), w32(head + 20, found);
    File f = cache_open(packs[pack].name, 1);
    if (!f) { plat_log("art: the package's file %s.bin is missing", packs[pack].name); return 0; }
    int good = f_cut(f) && f_write(f, head, n);
    for (int i = 0; good && i < count; i++) {
        if (!pc[i].size) continue;
        good = f_seek(v->f, pc[i].at);
        for (uint32_t b = 0; good && b < pc[i].blocks; b++) {
            uint32_t s = stored(v, pc[i].block + b);
            good = f_read(v->f, block, s) && f_write(f, block, s);
            plat_sleep(8); /* at most about 8 MB a second */
        }
    }
    good = good && f_settle(f) && f_seek(f, 0) && f_write(f, "DDBLOCKS", 8); /* on the disk before it says so */
    f_close(f);
    return good ? found ? 2 : 1 : 0;
}

/* which pieces of the first pack are not in its file */
static void look_missing(void) {
    static uint8_t h[1 << 17];
    File f = cache_open(packs[0].name, 0);
    if (!f) return;
    uint64_t size = f_size(f);
    uint32_t n = size < sizeof h ? (uint32_t)size : (uint32_t)sizeof h, at = HEAD;
    int got[MAX_PIECES] = { 0 };
    if (n > HEAD && f_read(f, h, n))
        for (uint32_t left = g32(h + 20); left && at < n; left--) {
            uint32_t k = h[at++];
            if (at + k + 8 > n) break;
            for (int i = 0; i < packs[0].count && i < MAX_PIECES; i++) if (strlen(packs[0].pieces[i].key) == k && !memcmp(packs[0].pieces[i].key, h + at, k)) got[i] = 1;
            uint32_t blocks = g32(h + at + k + 4);
            if (blocks > MAX_PIECE >> 16) break;
            at += k + 8 + 2 * blocks;
        }
    f_close(f);
    for (int i = 0; i < packs[0].count && i < MAX_PIECES; i++) missing[i] = !got[i];
}

static void copy_all(void) {
    Vbf v;
    int todo = 0, bad = 0, has = 0;
    uint32_t t0 = plat_ms();
    if (!vbf_open(&v)) { vbf_close(&v); state = FAILED; return; }
    for (int i = 0; i < npacks; i++) { int w = whole(i, v.mark); ready[i] = w == 2, todo += !w; }
    if (todo) {
        if (!vbf_directory(&v)) { plat_log("art: the archive's directory could not be read"); vbf_close(&v); state = FAILED; return; }
        for (int i = 0; i < npacks; i++) {
            if (whole(i, v.mark)) continue;
            int r = fill(&v, i);
            ready[i] = r == 2, bad += !r;
        }
    }
    vbf_close(&v);
    look_missing();
    for (int i = 0; i < npacks; i++) has += ready[i];
    plat_log("art: %d of %d files have something, %d copied now, %d could not be written, %u ms", has, npacks, todo - bad, bad, plat_ms() - t0);
    state = bad || !npacks || !ready[0] ? FAILED : READY;
}

void vbf_setup(const char *archive, const char *cache, const VbfPack *p, int count) {
    snprintf(archive_path, sizeof archive_path, "%s", archive);
    snprintf(cache_dir, sizeof cache_dir, "%s", cache);
    packs = p, npacks = count < MAX_PACKS ? count : MAX_PACKS;
}
void vbf_start(void) {
    if (state != WAITING) return;
    state = COPYING;
    if (!plat_thread(copy_all)) state = FAILED;
}
