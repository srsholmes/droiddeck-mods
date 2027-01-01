/* Takes the flat radar map, the blip and weapon icons, some pictures and the fonts out of the player's own pak
 * and puts them into map.bin and art.bin next to the helper, for the page. Done once, before the game runs;
 * nothing of it is shipped. Unpacking is done by the game's own unpacker (kraken).
 * Formats of the two files: packages/gta-de/src/files.ts. */
#include "gta_de.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <ctype.h>
#include <string.h>

#define FORMAT 1u
#define ART_FORMAT (FORMAT + (uint32_t)GAME.art_more) /* another number: art.bin is made again */
#define MAX_FILE (16u << 20)
Asset MAP, ART;

/* ---- a file being built */
typedef struct { uint8_t *p; size_t n, cap; int bad; } Out;
static uint8_t *grow(Out *o, size_t k) {
    if (o->bad) return NULL;
    if (o->n + k > o->cap) {
        size_t cap = (o->n + k) * 3 / 2 + 65536;
        uint8_t *p = cap > (96u << 20) ? NULL : realloc(o->p, cap);
        if (!p) { o->bad = 1; return NULL; }
        o->p = p, o->cap = cap;
    }
    o->n += k;
    return o->p + o->n - k;
}
static void add(Out *o, const void *d, size_t k) { uint8_t *p = grow(o, k); if (p) memcpy(p, d, k); }
static void add16(Out *o, uint32_t v) { uint8_t b[2] = { (uint8_t)v, (uint8_t)(v >> 8) }; add(o, b, 2); }
static void add32(Out *o, uint32_t v) { add16(o, v & 0xFFFF), add16(o, v >> 16); }
static void addf(Out *o, float f) { add(o, &f, 4); }

/* ---- the pak: version 11, not encrypted. Its two lists are read whole (15 MB) and given back at once */
typedef struct { char path[200]; uint32_t at; } Entry; /* at: place of its record in the packed list */
static void *pak;
static uint64_t pak_size;
static uint8_t *records;
static uint32_t records_n;
static Entry *entry;
static int nentry, cap_entry;
static uint8_t methods[8];                     /* 0 stored, 1 the game's own unpacker, 9 something else */

static uint8_t *part(uint64_t at, uint64_t n) {
    if (n > (64u << 20) || at > pak_size || n > pak_size - at) return NULL;
    uint8_t *p = malloc((size_t)n + 16);
    if (p && plat_file_read(pak, at, p, (uint32_t)n)) return memset(p + n, 0, 16), p;
    free(p);
    return NULL;
}
static int wanted(const char *dir, const char *name) {
    size_t n = strlen(dir), k = strlen(name);
    if (GAME.radar && !strcmp(dir, GAME.radar)) return 1;
    for (int i = 0; i < GAME.nart; i++) {
        const char *w = GAME.art[i].path;
        size_t l = strlen(w);
        if (l > n && !strncmp(w, dir, n) && !strncmp(w + n, name, l - n) && (k == l - n || name[l - n] == '.' || (GAME.art[i].ink == ART_ROADS && isdigit((unsigned char)name[l - n])))) return 1;
    }
    return 0;
}
/* A text of the lists: its length first. Wide text is skipped, nothing we want has any. */
static const uint8_t *text(const uint8_t *p, const uint8_t *end, const char **s) {
    *s = "";
    if (end - p < 4) return NULL;
    int32_t n = (int32_t)g32(p);
    p += 4;
    if (n < 0) return n < -4096 || end - p < -2 * (long)n ? NULL : p + -2 * n;
    if (n > 4096 || end - p < n || (n && p[n - 1])) return NULL;
    if (n) *s = (const char *)p;
    return p + n;
}
static const char *pak_open(void) {
    uint8_t foot[221], *list = NULL, *dirs = NULL;
    const char *why = "the list of the game's pak could not be read";
    if (!(pak = plat_file(GAME.pak))) return "the game's pak is not there";
    int64_t size = plat_file_size(pak);
    if (size < 4096 || !plat_file_read(pak, (uint64_t)size - sizeof foot, foot, sizeof foot)) return why;
    pak_size = (uint64_t)size;
    if (g32(foot + 17) != 0x5A6F12E1 || g32(foot + 21) != 11) return "the game's pak has a format this helper does not know";
    if (foot[16]) return "the game's pak is encrypted";
    uint64_t at = g64(foot + 25), n = g64(foot + 33);
    memset(methods, 9, sizeof methods), methods[0] = 0;
    for (int i = 0; i < 5; i++) if (!strncmp((const char *)foot + 61 + 32 * i, "Oodle", 6)) methods[i + 1] = 1;
    if (!(list = part(at, n))) return why;
    const uint8_t *p = list, *end = list + n;
    const char *s;
    uint64_t dir_at = 0, dir_n = 0;
    if (!(p = text(p, end, &s)) || end - p < 16) goto out;
    p += 12;
    if (g32(p)) p += 4 + 36; else p += 4;
    if (end - p < 48 || !g32(p)) goto out;
    dir_at = g64(p + 4), dir_n = g64(p + 12), p += 40;
    records_n = g32(p), p += 4;
    if ((uint64_t)(end - p) < records_n || !(records = malloc((size_t)records_n + 64))) goto out;
    memcpy(records, p, records_n), memset(records + records_n, 0, 64);
    free(list), list = NULL;
    if (!(dirs = part(dir_at, dir_n))) goto out;
    p = dirs, end = dirs + dir_n;
    uint32_t nd = g32(p);
    for (p += 4; nd--;) {
        const char *dir, *name;
        if (!(p = text(p, end, &dir)) || end - p < 4) goto out;
        uint32_t nf = g32(p);
        for (p += 4; nf--; p += 4) {
            if (!(p = text(p, end, &name)) || end - p < 4) goto out;
            if ((int32_t)g32(p) < 0 || strlen(dir) + strlen(name) >= sizeof entry->path || !wanted(dir, name)) continue;
            if (nentry == cap_entry) {
                Entry *e = realloc(entry, (size_t)(cap_entry = cap_entry * 2 + 256) * sizeof *e);
                if (!e) goto out;
                entry = e;
            }
            snprintf(entry[nentry].path, sizeof entry->path, "%s%s", dir, name);
            entry[nentry++].at = g32(p);
        }
    }
    why = nentry ? NULL : "the game's pak has none of the map's files";
out:
    free(list), free(dirs);
    return why;
}
static void pak_close(void) {
    if (pak) plat_file_close(pak);
    free(records), free(entry);
    pak = NULL, records = NULL, entry = NULL, nentry = cap_entry = 0;
}
/* One file out of the pak, to be freed. */
static uint8_t *unpack(const char *path, uint32_t *size) {
    const Entry *e = NULL;
    for (int i = 0; i < nentry && !e; i++) if (!strcmp(entry[i].path, path)) e = &entry[i];
    if (!e || e->at >= records_n) return NULL;
    const uint8_t *p = records + e->at, *end = records + records_n; /* and 64 zeros behind it */
    uint32_t f = g32(p), m = f >> 23 & 63, blocks = f >> 6 & 0xFFFF, block = f & 63;
    p += 4;
    if (block == 63) block = g32(p), p += 4; else block <<= 11;
#define NUMBER(bit) (f >> bit & 1 ? (p += 4, (uint64_t)g32(p - 4)) : (p += 8, g64(p - 8)))
    uint64_t at = NUMBER(31), raw = NUMBER(30), packed = m ? NUMBER(29) : raw;
#undef NUMBER
    int how = m < 6 ? methods[m] : 9;
    if (f >> 22 & 1 || how == 9 || !raw || raw > MAX_FILE || packed > MAX_FILE || (how && !blocks) || (blocks && end - p < 4 * (long)blocks)) return NULL;
    uint8_t *in = part(at + 53 + (m ? 4 + 16 * (uint64_t)blocks : 0), packed), *out = in ? malloc((size_t)raw + 64) : NULL;
    uint64_t i = 0, o = 0;
    int good = out != NULL;
    if (good && !how) memcpy(out, in, (size_t)raw), o = raw;
    for (uint32_t b = 0; good && how && b < blocks; b++) {
        uint64_t n = blocks == 1 ? packed : g32(p + 4 * b), want = blocks == 1 || raw - o < block ? raw - o : block;
        if (n > packed - i) good = 0;
        else if (n == want) memcpy(out + o, in + i, (size_t)n);
        else good = kraken(in + i, (int)n, out + o, (int)want);
        i += n, o += want;
    }
    free(in);
    if (!good || o != raw) { free(out); return NULL; }
    memset(out + raw, 0, 64);
    *size = (uint32_t)raw;
    return out;
}

/* ---- a cooked Unreal package: names and exports in .uasset, data in .uexp */
typedef struct { uint8_t *a, *e; uint32_t an, en, names, name_at, imports, import_at, exports, export_at, total, step; } Pkg;
static void pkg_free(Pkg *k) { free(k->a), free(k->e), memset(k, 0, sizeof *k); }
static int pkg_open(Pkg *k, const char *path) {
    char s[220];
    memset(k, 0, sizeof *k);
    snprintf(s, sizeof s, "%s.uasset", path), k->a = unpack(s, &k->an);
    snprintf(s, sizeof s, "%s.uexp", path), k->e = unpack(s, &k->en);
    if (!k->a || !k->e || k->an < 200 || g32(k->a) != 0x9E2A83C1u) { pkg_free(k); return 0; }
    uint32_t o = 24 + 20 * (g32(k->a + 20) & 63);
    if (o + 8 > k->an) { pkg_free(k); return 0; }
    k->total = g32(k->a + o), o += 4, o += 4 + (g32(k->a + o) & 255) + 4;
    if (o + 36 > k->an) { pkg_free(k); return 0; }
    const uint8_t *p = k->a + o;
    k->names = g32(p), k->name_at = g32(p + 4), k->exports = g32(p + 16), k->export_at = g32(p + 20), k->imports = g32(p + 24), k->import_at = g32(p + 28);
    uint32_t end = g32(p + 32);
    k->step = k->exports && end > k->export_at ? (end - k->export_at) / k->exports : 0;
    if (k->name_at >= k->an || k->names > 20000 || k->step < 44 || (uint64_t)k->export_at + (uint64_t)k->step * k->exports > k->an || (uint64_t)k->import_at + 28ull * k->imports > k->an) { pkg_free(k); return 0; }
    return 1;
}
static const char *name_of(const Pkg *k, uint32_t i) {
    const uint8_t *p = k->a + k->name_at, *end = k->a + k->an;
    const char *s = "";
    for (uint32_t j = 0; j <= i && j < k->names; j++) { if (!(p = text(p, end, &s))) return ""; p += 4; }
    return i < k->names ? s : "";
}
static uint32_t name_id(const Pkg *k, const char *want) {
    const uint8_t *p = k->a + k->name_at, *end = k->a + k->an;
    const char *s;
    for (uint32_t j = 0; j < k->names; j++, p += 4) { if (!(p = text(p, end, &s))) break; if (!strcmp(s, want)) return j; }
    return ~0u;
}
/* Floats of a struct property by its name, between two places of the data */
static int prop(const Pkg *k, uint32_t from, uint32_t to, const char *name, const char *kind, float *out, uint32_t n) {
    uint32_t a = name_id(k, name), b = name_id(k, "StructProperty"), c = name_id(k, kind);
    if (a == ~0u || b == ~0u || c == ~0u) return 0;
    if (to > k->en) to = k->en;
    for (uint32_t o = from; o + 49 + 4 * n <= to; o++) {
        const uint8_t *p = k->e + o;
        if (g32(p) != a || g32(p + 4) || g32(p + 8) != b || g32(p + 16) != 4 * n || g32(p + 24) != c || p[48]) continue;
        for (uint32_t i = 0; i < n; i++) out[i] = gf(p + 49 + 4 * i);
        return 1;
    }
    return 0;
}
static int export_named(const Pkg *k, const char *name, uint32_t *from, uint32_t *to) {
    uint32_t id = name_id(k, name);
    for (uint32_t i = 0; i < k->exports; i++) {
        const uint8_t *p = k->a + k->export_at + k->step * i;
        if (g32(p + 16) != id || g32(p + 20)) continue;
        *from = g32(p + 36) - k->total, *to = *from + g32(p + 28);
        return *from < k->en && *to <= k->en;
    }
    return 0;
}

/* ---- the map */
#define MAX_COLOURS 64
static struct { char name[48]; float rgba[4]; } colour[MAX_COLOURS];
static int ncolour;
static int colour_of(const char *name) { for (int i = 0; i < ncolour; i++) if (!strcmp(colour[i].name, name)) return i; return -1; }

/* A material's colour, linear light: the parameter's name, how it is tied (5 bytes), then four floats. */
static int tint(const Pkg *k, float *rgba) {
    static const uint8_t tied[5] = { 2, 0xFF, 0xFF, 0xFF, 0xFF };
    uint32_t id = name_id(k, "ColorMult");
    for (uint32_t o = 0; id != ~0u && o + 29 <= k->en; o++) {
        const uint8_t *p = k->e + o;
        if (g32(p) != id || g32(p + 4) || memcmp(p + 8, tied, 5)) continue;
        for (int i = 0; i < 4; i++) if (!((rgba[i] = gf(p + 13 + 4 * i)) >= 0 && rgba[i] <= 16)) return 0;
        return 1;
    }
    return 0;
}
/* The pieces lie on a small copy of the world. Two marks in the blueprint and their places in the world say how
 * the one is laid on the other: world = add + piece * times, in Unreal's centimetres. */
static int laid(float *add, float *times) {
    Pkg k;
    char path[200];
    float lo[3], hi[3], a[3], b[3];
    uint32_t f1, t1, f2, t2;
    snprintf(path, sizeof path, "%s%s", GAME.radar, GAME.radar_blueprint);
    if (!pkg_open(&k, path)) return 0;
    int good = prop(&k, 0, k.en, "MinWorldPosition", "Vector", lo, 3) && prop(&k, 0, k.en, "MaxWorldPosition", "Vector", hi, 3) &&
               export_named(&k, "MinSpot_GEN_VARIABLE", &f1, &t1) && export_named(&k, "MaxSpot_GEN_VARIABLE", &f2, &t2) &&
               prop(&k, f1, t1, "RelativeLocation", "Vector", a, 3) && prop(&k, f2, t2, "RelativeLocation", "Vector", b, 3);
    pkg_free(&k);
    for (int i = 0; good && i < 2; i++) {
        if (fabsf(b[i] - a[i]) < 1) return 0;
        times[i] = (hi[i] - lo[i]) / (b[i] - a[i]), add[i] = lo[i] - a[i] * times[i];
        if (!(times[i] > 100 && times[i] < 100000)) good = 0;
    }
    return good;
}
/* Order of a piece's materials: an array of structs, each starting with a reference to an imported object. The
 * sections point into it. The references are found by their property, "MaterialInterface". */
static int materials(const Pkg *k, int *of, int cap) {
    uint32_t a = name_id(k, "MaterialInterface"), b = name_id(k, "ObjectProperty");
    int n = 0;
    for (uint32_t o = 0; a != ~0u && b != ~0u && o + 29 <= k->en && n < cap; o++) {
        const uint8_t *p = k->e + o;
        if (g32(p) != a || g32(p + 4) || g32(p + 8) != b || g32(p + 16) != 4 || p[24]) continue;
        uint32_t i = ~g32(p + 25);
        of[n++] = i < k->imports ? colour_of(name_of(k, g32(k->a + k->import_at + 28 * i + 20))) : -1;
        o += 28;
    }
    return n;
}
static int piece(const Pkg *k, Out *o, const float *add_, const float *times, uint32_t *triangles) {
    int of[32], nof = materials(k, of, 32);
    for (uint32_t at = 0; at + 32 < k->en; at++) {
        const uint8_t *p = k->e + at;
        uint32_t n = g32(p + 4);
        if (g32(p) != 12 || g32(p + 8) != 12 || n != g32(p + 12) || !n || n > 400000 || (uint64_t)at + 16 + 12ull * n > k->en) continue;
        /* the sections end 14 bytes before the points; their number stands in front of them */
        uint32_t ns = 0, total = 0;
        const uint8_t *sec = NULL;
        for (ns = 1; ns <= 32 && 14 + 36 * ns + 4 <= at; ns++) {
            sec = p - 14 - 36 * ns, total = 0;
            if (g32(sec - 4) != ns) continue;
            uint32_t i = 0;
            for (; i < ns && g32(sec + 36 * i + 4) == total && g32(sec + 36 * i) < 32 && g32(sec + 36 * i + 8) <= k->en / 6 && total <= k->en; i++) total += 3 * g32(sec + 36 * i + 8);
            if (i == ns && total) break;
        }
        if (ns > 32 || 14 + 36 * ns + 4 > at) continue;
        const uint8_t *ix = NULL;
        uint32_t wide = 0;
        for (uint32_t q = at + 16 + 12 * n; q + 8 + 2 * (uint64_t)total <= k->en && !ix; q++) {
            const uint8_t *r = k->e + q;
            if (g32(r) != 1) continue;
            uint32_t bytes = g32(r + 4);
            if (bytes == 2 * total || (bytes == 4 * total && q + 8 + 4 * (uint64_t)total <= k->en)) {
                int fits = 1;
                wide = bytes == 4 * total;
                for (uint32_t i = 0; i < total && fits; i++) fits = (wide ? g32(r + 8 + 4 * i) : g16(r + 8 + 2 * i)) < n;
                if (fits) ix = r + 8;
            }
        }
        if (!ix) return 0;
        /* What is drawn over what is a matter of height, and a section can lie at several: one run of triangles
         * per material and height. */
        struct { int16_t of, level; uint32_t n; } run[128];
        uint32_t nrun = 0;
#define CORNER(i) (wide ? g32(ix + 4 * (i)) : g16(ix + 2 * (i)))
#define LEVEL(i) ((int16_t)lroundf(fmaxf(-32000, fminf(32000, gf(p + 16 + 12 * CORNER(i) + 8) * 100000))))
        for (uint32_t i = 0; i < ns; i++) {
            uint32_t m = g32(sec + 36 * i), from = g32(sec + 36 * i + 4), k = 3 * g32(sec + 36 * i + 8);
            int16_t c = (int16_t)(m < (uint32_t)nof ? of[m] : -1);
            for (uint32_t t = from; t < from + k; t += 3) {
                int16_t z = LEVEL(t);
                uint32_t r = 0;
                while (r < nrun && (run[r].of != c || run[r].level != z)) r++;
                if (r == nrun && nrun == 128) return 0; /* not what a flat map looks like */
                if (r == nrun) run[nrun].of = c, run[nrun].level = z, run[nrun++].n = 0;
                run[r].n += 3;
            }
        }
        add32(o, n), add32(o, nrun);
        for (uint32_t r = 0; r < nrun; r++) add16(o, (uint16_t)run[r].of), add16(o, (uint16_t)run[r].level), add32(o, run[r].n);
        for (uint32_t i = 0; i < n; i++)
            for (int j = 0; j < 2; j++) { /* decimetres of the game's world; its y runs the other way round */
                float w = (add_[j] + gf(p + 16 + 12 * i + 4 * j) * times[j]) / 10;
                if (j) w = -w;
                add16(o, (uint32_t)(int32_t)lroundf(w < -32000 ? -32000 : w > 32000 ? 32000 : w) & 0xFFFF);
            }
        for (uint32_t r = 0; r < nrun; r++)
            for (uint32_t i = 0; i < ns; i++) {
                uint32_t m = g32(sec + 36 * i), from = g32(sec + 36 * i + 4), k = 3 * g32(sec + 36 * i + 8);
                if ((int16_t)(m < (uint32_t)nof ? of[m] : -1) != run[r].of) continue;
                for (uint32_t t = from; t < from + k; t += 3)
                    if (LEVEL(t) == run[r].level) for (uint32_t c = 0; c < 3; c++) { if (n > 65535) add32(o, CORNER(t + c)); else add16(o, CORNER(t + c)); }
            }
#undef CORNER
#undef LEVEL
        *triangles += total / 3;
        return 1;
    }
    return 0;
}
static void header(Out *o, const char *magic, uint32_t format) { add(o, magic, 8), add32(o, format), add32(o, (uint32_t)pak_size), add32(o, (uint32_t)(pak_size >> 32)); }

static const char *make_map(void) {
    float plus[2], times[2];
    uint32_t pieces = 0, bad = 0, triangles = 0;
    size_t dir = strlen(GAME.radar);
    if (!laid(plus, times)) return "how the map lies in the world could not be read";
    ncolour = 0;
    for (int i = 0; i < nentry && ncolour < MAX_COLOURS; i++) {
        const char *s = entry[i].path, *dot = strrchr(s, '.');
        if (strncmp(s, GAME.radar, dir) || strncmp(s + dir, "MI_", 3) || !dot || strcmp(dot, ".uasset")) continue;
        char path[200];
        Pkg k;
        snprintf(path, sizeof path, "%.*s", (int)(dot - s), s);
        if (!pkg_open(&k, path)) continue;
        if (tint(&k, colour[ncolour].rgba)) snprintf(colour[ncolour++].name, sizeof colour->name, "%s", path + dir);
        pkg_free(&k);
    }
    if (!ncolour) return "the map's colours could not be read";
    Out o = { 0 };
    header(&o, "\0\0\0\0\0\0\0\0", FORMAT);
    add32(&o, (uint32_t)ncolour);
    for (int i = 0; i < ncolour; i++) { add(&o, colour[i].name, sizeof colour->name); for (int j = 0; j < 4; j++) addf(&o, colour[i].rgba[j]); }
    size_t count = o.n;
    add32(&o, 0);
    for (int i = 0; i < nentry && !o.bad; i++) {
        const char *s = entry[i].path, *dot = strrchr(s, '.');
        if (strncmp(s, GAME.radar, dir) || strncmp(s + dir, "SM_", 3) || strstr(s + dir, "Water_Plane") || !dot || strcmp(dot, ".uasset")) continue;
        char path[200];
        Pkg k;
        size_t was = o.n;
        snprintf(path, sizeof path, "%.*s", (int)(dot - s), s);
        if (pkg_open(&k, path) && piece(&k, &o, plus, times, &triangles)) pieces++;
        else if (o.n = was, ++bad <= 3) plat_log("map: %s could not be read", path + dir);
        pkg_free(&k);
        reader_busy(), plat_sleep(1);
    }
    plat_log("map: %u pieces, %u triangles, %u could not be read, %u KB", pieces, triangles, bad, (unsigned)(o.n >> 10));
    const char *why = o.bad ? "not enough memory for the map" : !pieces || bad * 4 > pieces ? "the map's pieces could not be read" : NULL;
    if (!why) {
        for (int i = 0; i < 4; i++) o.p[count + (size_t)i] = (uint8_t)(pieces >> 8 * i);
        memcpy(o.p, "GTADEMAP", 8);
        if (!plat_save("map.bin", o.p, o.n)) why = "map.bin could not be written";
    }
    free(o.p);
    return why;
}

/* ---- the roads: the game's own network for the line on its radar, a cooked list of tagged values. Every entry of a
 * list has the same length, so the places of its fields are looked up once, in the first one. */
typedef struct { uint32_t name, kind, of, at, size, next; } Tag; /* names as numbers; of: what a list holds; at: the value */
static int tag(const Pkg *k, uint32_t o, Tag *t) {
    if ((uint64_t)o + 25 > k->en) return 0;
    const uint8_t *p = k->e + o;
    memset(t, 0, sizeof *t);
    t->name = g32(p), t->kind = g32(p + 8), t->size = g32(p + 16), o += 24;
    if (t->name >= k->names || t->kind >= k->names || !strcmp(name_of(k, t->name), "None")) return 0;
    const char *kind = name_of(k, t->kind);
    if (!strcmp(kind, "StructProperty")) o += 24;
    else if (!strcmp(kind, "BoolProperty")) t->at = o, o += 1; /* its value stands in the tag */
    else if (!strcmp(kind, "ByteProperty") || !strcmp(kind, "ArrayProperty")) t->of = g32(p + 24), o += 8;
    if ((uint64_t)o + 1 > k->en || k->e[o]) return 0;
    if (!t->at) t->at = o + 1;
    if (t->size > k->en || (uint64_t)o + 1 + t->size > k->en) return 0;
    t->next = o + 1 + t->size;
    return 1;
}
typedef struct { const char *name; uint32_t size, at; } Field; /* size 0: yes or no */
static int list_of(const Pkg *k, const char *name, Field *field, int nfield, const uint8_t **first, uint32_t *n, uint32_t *step) {
    Tag t, f;
    uint32_t id = name_id(k, name), o = 0;
    int got = 0, ok;
    while ((ok = tag(k, o, &t)) && t.name != id) o = t.next;
    if (!ok || id == ~0u || strcmp(name_of(k, t.kind), "ArrayProperty") || strcmp(name_of(k, t.of), "StructProperty") || t.size < 53) return 0;
    *n = g32(k->e + t.at), o = t.at + 53; /* the number, then a tag for all entries */
    if (!*n || *n > 60000 || (t.size - 53) % *n) return 0;
    *step = (t.size - 53) / *n, *first = k->e + o;
    for (uint32_t end = o + *step; o < end && tag(k, o, &f); o = f.next)
        for (int i = 0; i < nfield; i++)
            if (!strcmp(name_of(k, f.name), field[i].name) && f.size == field[i].size && f.next <= end) field[i].at = f.at - (t.at + 53), got++;
    for (uint32_t i = 1; i < *n; i++) if (memcmp(*first + i * *step, *first, 25)) return 0;
    return got == nfield;
}
/* Places x, y, z in decimetres and what they are; then every way between two of them once, with its lanes there and back.
 * Format: readRoads in packages/gta-de/src/files.ts. The network lies in files path0, path1 ...: San Andreas has one for
 * each of 64 squares of the state, the others have one. A place is known by its file and its number there.
 * foot: the footpaths instead, a network of their own without lanes. */
#define MAX_PARTS 100
static int roads(Out *o, const char *path, int foot) {
    enum { WATER = 1, OFF = 2 };
    Field node[] = { { "Position", 12, 0 }, { "IndexAdjacentNodes", 4, 0 }, { "NumAdjacentNodes", 1, 0 }, { "bWaterNode", 0, 0 }, { "bSwitchedOff", 0, 0 }, { "NodeIndex", 4, 0 } };
    Field link[] = { { "Node1Region", 4, 0 }, { "Node1Index", 4, 0 }, { "LanesTo", 1, 0 }, { "LanesFrom", 1, 0 } };
    Field next[] = { { "AdjNodeRegion", 4, 0 }, { "AdjNodeIndex", 4, 0 }, { "LinkRegion", 2, 0 }, { "LinkIndex", 2, 0 } };
    /* of each file: where its places begin in our list, the number of the first, how many are for cars, how many only the radar has. Those close
     * gaps between the roads; their numbers go on behind the footpaths */
    struct { uint32_t at, first, cars, radar, radar_from, links, nlinks; } in[MAX_PARTS];
    Out way = { 0 }, lane = { 0 }; /* way: from (ours), to (file, number there), its lanes (file, number there). lane: towards (file, number), lanes */
    size_t head = o->n;
    uint32_t places = 0, parts = 0, ways = 0;
    int good = 1;
    add32(o, 0), add32(o, 0);
    for (; good && parts < MAX_PARTS; parts++) {
        const uint8_t *p[2], *l, *a;
        uint32_t n[2] = { 0, 0 }, step = 0, nl, sl, na, sa, radar_step, radar_from = 0, first = 0;
        char s[200];
        Pkg k;
        Field same[6];
        snprintf(s, sizeof s, "%s%u", path, parts);
        if (!pkg_open(&k, s)) break;
        good = list_of(&k, foot ? "PedNodes" : "CarNodes", node, 6, &p[0], &n[0], &step);
        if (foot && !good) n[0] = 0, good = 1; /* a square without footpaths */
        else if (foot) first = g32(p[0] + node[5].at);
        good = good && list_of(&k, "Links", link, 4, &l, &nl, &sl) && list_of(&k, "Adjacents", next, 4, &a, &na, &sa);
        memcpy(same, node, sizeof same); /* both lists are read with the places of the cars' fields, so the radar's must be the same */
        if (good && !foot && list_of(&k, "RadarNodes", same, 6, &p[1], &n[1], &radar_step) && radar_step == step && !memcmp(same, node, sizeof same)) radar_from = g32(p[1] + node[5].at);
        else n[1] = 0;
        if (places + n[0] + n[1] > 65535) good = 0;
        in[parts].at = places, in[parts].first = first, in[parts].cars = n[0], in[parts].radar = n[1], in[parts].radar_from = radar_from;
        in[parts].links = (uint32_t)(lane.n / 12), in[parts].nlinks = good ? nl : 0;
        for (uint32_t i = 0; good && i < nl; i++) {
            const uint8_t *w = l + i * sl;
            add(&lane, w + link[0].at, 4), add(&lane, w + link[1].at, 4), add16(&lane, w[link[2].at]), add16(&lane, w[link[3].at]);
        }
        for (int kind = 0; good && kind < 2; kind++)
            for (uint32_t i = 0; i < n[kind]; i++, places++) {
                const uint8_t *q = p[kind] + i * step;
                for (int j = 0; j < 3; j++) {
                    float w = gf(q + node[0].at + 4 * j) / 10;
                    add16(o, (uint32_t)(int32_t)lroundf(fmaxf(-32000, fminf(32000, j == 1 ? -w : w))) & 0xFFFF);
                }
                add16(o, (q[node[3].at] ? WATER : 0) | (q[node[4].at] ? OFF : 0));
                uint32_t from = g32(q + node[1].at), me = kind ? radar_from + i : first + i;
                for (uint32_t j = from; j < from + q[node[2].at] && j < na; j++) {
                    const uint8_t *b = a + j * sa;
                    uint32_t there = g32(b + next[0].at), to = g32(b + next[1].at);
                    if (there < parts || (there == parts && to <= me)) continue; /* both ends list the way: taken at the first */
                    add32(&way, places), add32(&way, there), add32(&way, to), add32(&way, g16(b + next[2].at)), add32(&way, g16(b + next[3].at));
                }
            }
        pkg_free(&k);
        reader_busy(), plat_sleep(1);
    }
    if (o->bad || way.bad || lane.bad) good = 0;
    for (size_t i = 0; good && i < way.n; i += 20) {
        uint32_t there = g32(way.p + i + 4), to = g32(way.p + i + 8), by = g32(way.p + i + 12), l = g32(way.p + i + 16), at = to - in[there].first;
        if (there >= parts || (by >= parts && !foot)) { good = 0; break; } /* a file is missing */
        if (to < in[there].first || at >= in[there].cars) {
            if (foot || to < in[there].radar_from || to - in[there].radar_from >= in[there].radar) continue; /* a footpath */
            at = in[there].cars + (to - in[there].radar_from);
        }
        if (foot) { add16(o, g32(way.p + i)), add16(o, in[there].at + at), add16(o, 0), ways++; continue; }
        if (l >= in[by].nlinks) continue;
        const uint8_t *w = lane.p + 12 * (size_t)(in[by].links + l);
        int towards = g32(w) == there && g32(w + 4) == to; /* its first lanes lead to the place it names */
        add16(o, g32(way.p + i)), add16(o, in[there].at + at), add16(o, w[towards ? 8 : 10] | (uint32_t)w[towards ? 10 : 8] << 8), ways++;
    }
    if (good && !o->bad) for (int i = 0; i < 4; i++) o->p[head + (size_t)i] = (uint8_t)(places >> 8 * i), o->p[head + 4 + (size_t)i] = (uint8_t)(ways >> 8 * i);
    free(way.p), free(lane.p);
    plat_log("%s: %u places, %u ways, %u files", foot ? "footpaths" : "roads", places, ways, parts);
    return good && ways;
}

/* ---- pictures and fonts */
enum { PIC_BGRA, PIC_DXT1, PIC_DXT5, PIC_INK, PIC_RAW };
static int picture(Out *o, const Art *a) {
    const char *name = strrchr(a->path, '/') + 1;
    size_t ln = strlen(name);
    if (strrchr(name, '.')) { /* a file as it is, such as a font */
        uint32_t n;
        uint8_t *p = unpack(a->path, &n);
        if (!p) return 0;
        add16(o, (uint32_t)ln), add16(o, PIC_RAW), add16(o, 0), add16(o, 0), add32(o, n), add(o, name, ln), add(o, p, n);
        free(p);
        return 1;
    }
    if (a->ink == ART_ROADS || a->ink == ART_PATHS) {
        Out r = { 0 };
        int foot = a->ink == ART_PATHS, got = roads(&r, a->path, foot) && !r.bad;
        if (got) add16(o, 5), add16(o, PIC_RAW), add16(o, 0), add16(o, 0), add32(o, (uint32_t)r.n), add(o, foot ? "paths" : "roads", 5), add(o, r.p, r.n);
        free(r.p);
        return got;
    }
    Pkg k;
    if (!pkg_open(&k, a->path)) return 0;
    int good = 0;
    for (uint32_t at = 0; at + 40 < k.en; at++) {
        const uint8_t *p = k.e + at;
        if (p[0] != 'P' || p[1] != 'F' || p[2] != '_') continue;
        int kind = !strcmp((const char *)p, "PF_B8G8R8A8") ? PIC_BGRA : !strcmp((const char *)p, "PF_DXT1") ? PIC_DXT1 : !strcmp((const char *)p, "PF_DXT5") ? PIC_DXT5 : -1;
        if (kind < 0) break;
        const uint8_t *q = p + strlen((const char *)p) + 1, *end = k.e + k.en;
        uint32_t mips = g32(q + 4);
        for (q += 8; mips--;) { /* the first size that is small enough, or the smallest */
            if (end - q < 36) break;
            uint32_t n = g32(q + 12);
            if ((uint64_t)(end - q) < 36ull + n) break;
            const uint8_t *data = q + 24;
            uint32_t w = g32(data + n), h = g32(data + n + 4);
            q = data + n + 12;
            if ((a->max_width && w > (uint32_t)a->max_width && mips) || !w || !h || w > 4096 || h > 4096) continue;
            if (n < (kind == PIC_BGRA ? 4 * w * h : kind == PIC_DXT1 ? w * h / 2 : w * h)) break;
            int ink = a->ink && kind == PIC_BGRA;
            add16(o, (uint32_t)ln), add16(o, ink ? PIC_INK : (uint32_t)kind), add16(o, w), add16(o, h), add32(o, ink ? w * h : n), add(o, name, ln);
            uint8_t *d = grow(o, ink ? w * h : n);
            if (d && !ink) memcpy(d, data, n);
            for (uint32_t i = 0; d && ink && i < w * h; i++) d[i] = (uint8_t)((data[4 * i + 1] & 0xF0) | data[4 * i + 3] >> 4); /* 16 greys, 16 steps of see-through */
            good = 1;
            break;
        }
        break;
    }
    pkg_free(&k);
    return good;
}
static const char *make_art(void) {
    Out o = { 0 };
    uint32_t got = 0;
    header(&o, "\0\0\0\0\0\0\0\0", ART_FORMAT);
    size_t count = o.n;
    add32(&o, 0);
    for (int i = 0; i < GAME.nart; i++) {
        if (picture(&o, &GAME.art[i])) got++;
        else plat_log("art: %s could not be read", GAME.art[i].path);
        reader_busy(), plat_sleep(1);
    }
    plat_log("art: %u of %d pictures and fonts, %u KB", got, GAME.nart, (unsigned)(o.n >> 10));
    const char *why = o.bad ? "not enough memory for the pictures" : !got ? "none of the pictures could be read" : NULL;
    if (!why) {
        for (int i = 0; i < 4; i++) o.p[count + (size_t)i] = (uint8_t)(got >> 8 * i);
        memcpy(o.p, "GTADEART", 8);
        if (!plat_save("art.bin", o.p, o.n)) why = "art.bin could not be written";
    }
    free(o.p);
    return why;
}

static int made(const char *name, const char *magic, uint32_t format, uint64_t size) {
    uint8_t h[20];
    return plat_own(name, 0, h, sizeof h) && !memcmp(h, magic, 8) && g32(h + 8) == format && g64(h + 12) == size;
}
static void done(Asset *a, const char *what, const char *why) {
    a->state = why ? ASSET_FAILED : ASSET_READY, a->stamp = (uint32_t)pak_size;
    snprintf(a->why, sizeof a->why, "%s", why ? why : "");
    plat_log("%s: %s", what, why ? why : "ready");
}
void assets_make(int skip) {
    uint32_t t = plat_ms();
    void *f = GAME.pak ? plat_file(GAME.pak) : NULL;
    int64_t size = f ? plat_file_size(f) : -1;
    if (f) plat_file_close(f);
    pak_size = size > 0 ? (uint64_t)size : 0;
    if (GAME.radar && f && made("map.bin", "GTADEMAP", FORMAT, pak_size)) done(&MAP, "map", NULL);
    if (GAME.nart && f && made("art.bin", "GTADEART", ART_FORMAT, pak_size)) done(&ART, "art", NULL);
    if (MAP.state == ASSET_READY && ART.state == ASSET_READY) return;
    const char *why = skip ? "unpacking ended the helper before; start the game again to retry" : !GAME.pak ? "this game has no list of map files yet" : pak_open();
    if (MAP.state != ASSET_READY) done(&MAP, "map", why ? why : GAME.radar ? make_map() : "this game's map files are not known yet");
    if (ART.state != ASSET_READY) done(&ART, "art", why ? why : GAME.nart ? make_art() : "this game's pictures are not known yet");
    pak_close();
    plat_log("map and art: took %u ms", plat_ms() - t);
}
