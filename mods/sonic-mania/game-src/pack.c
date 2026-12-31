#include "pack.h"
#include "addr.h"
#include "helper.h"
#include <ctype.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* ------------------------------------------------------------------ md5, after RFC 1321 */
static uint32_t rol(uint32_t v, int by) { return v << by | v >> (32 - by); }
static void md5_block(uint32_t s[4], const uint8_t *p) {
    static uint32_t sine[64];
    static const uint8_t turn[4][4] = { { 7, 12, 17, 22 }, { 5, 9, 14, 20 }, { 4, 11, 16, 23 }, { 6, 10, 15, 21 } };
    if (!sine[0]) for (int i = 0; i < 64; i++) sine[i] = (uint32_t)(int64_t)floor(fabs(sin(i + 1)) * 4294967296.0);
    uint32_t a = s[0], b = s[1], c = s[2], d = s[3];
    for (int i = 0; i < 64; i++) {
        uint32_t f;
        int from;
        switch (i / 16) {
        case 0: f = (b & c) | (~b & d), from = i; break;
        case 1: f = (d & b) | (~d & c), from = 5 * i + 1; break;
        case 2: f = b ^ c ^ d, from = 3 * i + 5; break;
        default: f = c ^ (b | ~d), from = 7 * i;
        }
        uint32_t next = b + rol(a + f + sine[i] + g32(p + 4 * (from & 15)), turn[i / 16][i & 3]);
        a = d, d = c, c = b, b = next;
    }
    s[0] += a, s[1] += b, s[2] += c, s[3] += d;
}
void md5(const void *data, size_t n, uint8_t out[16]) {
    const uint8_t *p = data;
    uint32_t s[4] = { 0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476 };
    uint8_t last[128] = { 0 };
    size_t left = n % 64, end = left < 56 ? 64 : 128;
    for (size_t i = 0; i + 64 <= n; i += 64) md5_block(s, p + i);
    if (left) memcpy(last, p + n - left, left);
    last[left] = 0x80;
    for (int i = 0; i < 8; i++) last[end - 8 + i] = (uint8_t)((uint64_t)n * 8 >> 8 * i);
    for (size_t i = 0; i < end; i += 64) md5_block(s, last + i);
    for (int i = 0; i < 16; i++) out[i] = (uint8_t)(s[i / 4] >> 8 * (i % 4));
}

/* ------------------------------------------------------------------ the pack */
#define PACK "Data.rsdk"
#define MAX_FILE (8u << 20)
static uint8_t *dir; /* 24 bytes a file: md5 of the name, start, size and the mark of a scrambled one */
static int nfiles;

/* The engine keeps an md5 as four numbers with the high byte first. */
static void swapped(const uint8_t in[16], uint8_t out[16]) { for (int i = 0; i < 16; i++) out[i] = in[i ^ 3]; }

int pack_open(void) {
    uint8_t head[8];
    void *f = plat_file(PACK);
    if (!f) return 0;
    free(dir), dir = NULL, nfiles = 0;
    int good = plat_file_read(f, 0, head, 8) && !memcmp(head, "RSDKv5", 6) && (nfiles = (int)g16(head + 6)) > 0;
    good = good && (dir = malloc((size_t)nfiles * 24)) && plat_file_read(f, 8, dir, (uint32_t)nfiles * 24);
    if (!good) free(dir), dir = NULL, nfiles = 0;
    plat_file_close(f);
    return good;
}
static void clear_up(uint8_t *b, uint32_t n, const char *name) {
    char upper[128], size[12];
    uint8_t h[16], a[16], z[16];
    size_t len = strlen(name);
    for (size_t i = 0; i < len; i++) upper[i] = (char)toupper((unsigned char)name[i]);
    md5(upper, len, h), swapped(h, a);
    md5(size, (size_t)snprintf(size, sizeof size, "%u", n), h), swapped(h, z);
    int no = (int)(n / 4 & 0x7F), at = 0, bt = 8, swap = 0;
    for (uint32_t i = 0; i < n; i++) {
        uint8_t x = (uint8_t)(b[i] ^ no ^ z[bt++]);
        if (swap) x = (uint8_t)(x << 4 | x >> 4);
        b[i] = x ^ a[at++];
        if (at <= 15) {
            if (bt > 12) bt = 0, swap ^= 1;
        } else if (bt <= 8) at = 0, swap ^= 1;
        else {
            no = (no + 2) & 0x7F;
            if (swap) swap = 0, at = no % 7, bt = no % 12 + 2;
            else swap = 1, at = no % 12 + 3, bt = no % 7;
        }
    }
}
uint8_t *pack_get(const char *name, size_t *n) {
    char lower[128];
    uint8_t h[16], key[16];
    size_t len = strlen(name);
    *n = 0;
    if (len >= sizeof lower) return NULL;
    for (size_t i = 0; i < len; i++) lower[i] = (char)tolower((unsigned char)name[i]);
    md5(lower, len, h), swapped(h, key);
    for (int i = 0; i < nfiles; i++) {
        const uint8_t *e = dir + 24 * i;
        if (memcmp(e, key, 16)) continue;
        uint32_t size = g32(e + 20) & 0x7FFFFFFF;
        void *f = size && size <= MAX_FILE ? plat_file(PACK) : NULL;
        uint8_t *b = f ? malloc(size) : NULL;
        if (b && !plat_file_read(f, g32(e + 16), b, size)) free(b), b = NULL;
        if (f) plat_file_close(f);
        if (!b) return NULL;
        if (e[23] & 0x80) clear_up(b, size, name);
        *n = size;
        return b;
    }
    return NULL;
}

/* ------------------------------------------------------------------ what is in the files */
typedef struct { const uint8_t *p; size_t left; int bad; } Cur; /* the one way to read a file; past its end everything is 0 */
static const uint8_t *take(Cur *c, size_t n) {
    static const uint8_t none[64];
    if (c->bad || n > c->left) { c->bad = 1; return none; }
    const uint8_t *p = c->p;
    c->p += n, c->left -= n;
    return p;
}
static uint32_t u8(Cur *c) { return take(c, 1)[0]; }
static uint32_t u16(Cur *c) { return g16(take(c, 2)); }
static uint32_t u32(Cur *c) { return g32(take(c, 4)); }
static void text(Cur *c, char *out, size_t cap) {
    size_t n = u8(c), k = 0;
    const uint8_t *p = take(c, n);
    if (!c->bad) for (; k < n && k + 1 < cap && p[k]; k++) out[k] = p[k] >= 0x20 && p[k] < 0x7F ? (char)p[k] : '?';
    out[k] = 0;
}
static void name_of(Cur *c, uint8_t h[16]) {
    char s[256];
    text(c, s, sizeof s);
    md5(s, strlen(s), h);
}
static void palettes(Cur *c) {
    for (int bank = 0; bank < 8; bank++)
        for (uint32_t rows = u16(c); rows; rows &= rows - 1) take(c, 48);
}

static int category_of(const char *s) {
    static const char *const known[] = { "Mania Mode", "Encore Mode", "Special Stage", "Blue Spheres", "Pinball", "Presentation" };
    for (int i = 0; i < OTHER; i++) if (!strcmp(s, known[i])) return i;
    return OTHER;
}
int read_config(const uint8_t *b, size_t n, GameConfig *g) {
    Cur c = { b, n, 0 };
    char s[256], zone[33] = "";
    memset(g, 0, sizeof *g);
    if (memcmp(take(&c, 4), "CFG", 4)) return 0;
    for (int i = 0; i < 3; i++) text(&c, s, sizeof s); /* title, subtitle, version */
    take(&c, 3);                                       /* what the game starts with */
    g->nnames = (int)u8(&c);
    for (int i = 0; i < g->nnames; i++) name_of(&c, g->names[i]);
    palettes(&c);
    for (uint32_t i = u8(&c); i; i--) text(&c, s, sizeof s), take(&c, 1); /* sounds */
    take(&c, 2);
    for (uint32_t cats = u8(&c); cats && !c.bad; cats--) {
        text(&c, s, sizeof s);
        int category = category_of(s);
        for (uint32_t i = u8(&c); i && !c.bad; i--) {
            if (g->n == MAX_SCENES) return 0;
            SceneEntry *e = &g->at[g->n++];
            text(&c, s, sizeof s), text(&c, e->folder, sizeof e->folder), text(&c, e->id, sizeof e->id);
            e->filter = (uint8_t)u8(&c), e->category = (uint8_t)category;
            if (!e->filter) e->filter = 0xFF; /* none: the game keeps it as all */
            /* "Green Hill Zone 1", and the next one only "2" */
            char *z = strstr(s, " Zone"), *act = s;
            if (z) {
                act = strrchr(z + 1, ' ');
                *z = 0;
                snprintf(zone, sizeof zone, "%s", s);
            } else if (!isdigit((unsigned char)s[0])) act = NULL, snprintf(zone, sizeof zone, "%s", s);
            snprintf(e->zone, sizeof e->zone, "%s", zone);
            snprintf(e->act, sizeof e->act, "%s", act ? act + (*act == ' ') : "");
        }
    }
    return !c.bad && g->n > 0;
}

static int listed(const uint8_t h[16], const uint8_t (*names)[16], int n) {
    for (int i = 0; i < n; i++) if (!memcmp(h, names[i], 16)) return 1;
    return 0;
}
int read_act(const GameConfig *g, const uint8_t *stage, size_t nstage, const uint8_t *scene, size_t nscene, uint8_t filter, Act *a) {
    static uint8_t own[256][16], kept[65536]; /* kept: by the slot in the file, whether the game keeps what stands there */
    static uint8_t kind_of[3][16], filter_name[16], id_name[16];
    if (!filter_name[0]) {
        md5("SpecialRing", 11, kind_of[RING]), md5("StarPost", 8, kind_of[POST]), md5("SignPost", 8, kind_of[GOAL]);
        md5("filter", 6, filter_name), md5("id", 2, id_name);
    }
    memset(a, 0, sizeof *a), memset(kept, 0, sizeof kept);
    Cur c = { stage, nstage, 0 };
    if (memcmp(take(&c, 4), "CFG", 4)) return 0;
    int global = u8(&c) != 0, nown = (int)u8(&c);
    for (int i = 0; i < nown; i++) name_of(&c, own[i]);
    if (c.bad) return 0;

    c = (Cur){ scene, nscene, 0 };
    if (memcmp(take(&c, 4), "SCN", 4)) return 0;
    take(&c, 16), take(&c, u8(&c) + 1u); /* for the editor */
    for (uint32_t layers = u8(&c); layers && !c.bad; layers--) {
        char s[256];
        take(&c, 1), text(&c, s, sizeof s), take(&c, 2);
        int w = (int)u16(&c), h = (int)u16(&c);
        take(&c, 4), take(&c, 6 * (size_t)u16(&c));
        for (int packed = 0; packed < 2; packed++) take(&c, u32(&c)); /* scrolling and tiles; the page reads them */
        if (!strncmp(s, "FG", 2) && (uint32_t)w * (uint32_t)h > (uint32_t)a->w * (uint32_t)a->h) a->w = w, a->h = h;
    }
    for (uint32_t classes = u8(&c); classes && !c.bad; classes--) {
        const uint8_t *h = take(&c, 16);
        int kind = -1, known = listed(h, own, nown) || (global && listed(h, g->names, g->nnames));
        for (int k = 0; k < 3; k++) if (!memcmp(h, kind_of[k], 16)) kind = k;
        uint32_t nvars = u8(&c), types[256], filter_at = 256, id_at = 256;
        for (uint32_t i = 1; i < nvars; i++) { /* the first one, the filter, is only counted */
            const uint8_t *v = take(&c, 16);
            if (!memcmp(v, filter_name, 16)) filter_at = i;
            if (!memcmp(v, id_name, 16)) id_at = i;
            types[i] = u8(&c);
        }
        for (uint32_t n = u16(&c); n && !c.bad; n--) {
            uint32_t slot = u16(&c), mask = 0xFF;
            Thing t = { .kind = kind, .slot = (int)slot };
            t.x = (int32_t)u32(&c);
            t.y = (int32_t)u32(&c);
            for (uint32_t i = 1; i < nvars; i++) {
                static const uint8_t size[12] = { 1, 2, 4, 1, 2, 4, 4, 4, 0, 8, 4, 4 };
                if (types[i] > 11) return 0;
                const uint8_t *v = take(&c, types[i] == 8 ? 2 * (size_t)u16(&c) : size[types[i]]);
                if (types[i] == 8) continue; /* a text may be empty, and is no number */
                if (i == filter_at && known) mask = g8(v);
                if (i == id_at) t.id = size[types[i]] == 4 ? (int32_t)g32(v) : (int32_t)g8(v);
            }
            kept[slot] = (mask & filter) != 0;
            if (kind >= 0 && known && kept[slot] && !c.bad && a->n < MAX_THINGS) a->at[a->n++] = t;
        }
    }
    if (c.bad || !a->w || !a->h) return 0;
    /* The game leaves out what the mode does not have and closes the gaps. */
    int place = FIRST_SLOT;
    for (int slot = 0; slot < 65536; slot++) {
        if (!kept[slot]) continue;
        for (int i = 0; i < a->n; i++) if (a->at[i].slot == slot) a->at[i].slot = -1 - place; /* below 0: done */
        place++;
    }
    int n = 0;
    for (int i = 0; i < a->n; i++) { /* still 0 or more: something else came into the same slot later, and was left out */
        if (a->at[i].slot >= 0) continue;
        a->at[n] = a->at[i], a->at[n].slot = -1 - a->at[n].slot, n++;
    }
    a->n = n;
    return 1;
}
