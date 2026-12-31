/* The game writes and reads its saves field by field, each with its name as a text next to it. So the program itself says
 * where a field is: after the instruction that hands over "worldmap" comes the one that fills the explored rooms. Several
 * fields must agree on where an object starts, and others must lie where addr.h has them; else this build is not read. */
#include "find.h"
#include <string.h>

#define AFTER 0x80u /* so far behind the text's use its field is filled */

static uint32_t u16(const uint8_t *p) { return p[0] | (uint32_t)p[1] << 8; }
static uint32_t u32(const uint8_t *p) { return u16(p) | u16(p + 2) << 16; }

typedef struct { uint32_t va, vn, at, n, flags; } Part;
typedef struct {
    const uint8_t *f;
    size_t n;
    uint32_t base;
    Part part[16];
    int parts, code, data;
} Exe;

static const char *open_exe(Exe *e) {
    const uint8_t *f = e->f;
    if (e->n < 0x200 || f[0] != 'M' || f[1] != 'Z') return "its program is not a Windows program";
    uint32_t pe = u32(f + 0x3C);
    if (pe > e->n - 0x100 || u32(f + pe) != 0x4550) return "its program is not a Windows program";
    if (u16(f + pe + 4) != 0x14C) return "its program is not the 32-bit one";
    uint32_t count = u16(f + pe + 6), table = pe + 24 + u16(f + pe + 20);
    e->base = u32(f + pe + 52);
    e->code = e->data = -1;
    if (count > 16 || table > e->n || e->n - table < 40 * count) return "its program could not be understood";
    for (uint32_t i = 0; i < count; i++) {
        const uint8_t *s = f + table + 40 * i;
        Part p = { u32(s + 12), u32(s + 8), u32(s + 20), u32(s + 16), u32(s + 36) };
        if (p.at > e->n) return "its program is cut off";
        if (p.n > e->n - p.at) return "its program is cut off";
        if (p.flags & 0x20000000 && e->code < 0) e->code = (int)i;
        if (p.flags & 0x80000000 && (e->data < 0 || p.vn > e->part[e->data].vn)) e->data = (int)i;
        e->part[i] = p;
    }
    e->parts = (int)count;
    if (e->code < 0 || e->data < 0 || e->code == e->data) return "its program could not be understood";
    return NULL;
}

/* The next use of a text with exactly these letters: the place after the instruction that hands it over, 0 without one. */
typedef struct { uint32_t text, use; int part; } Search;
static uint32_t next_use(const Exe *e, const char *name, Search *s) {
    size_t len = strlen(name) + 1;
    const Part *c = &e->part[e->code];
    for (; s->part < e->parts; s->part++, s->text = s->use = 0) {
        const Part *p = &e->part[s->part];
        if (s->part == e->code || p->n < len + 1) continue;
        for (; s->text + len < p->n; s->text++, s->use = 0) {
            const uint8_t *t = e->f + p->at + s->text;
            if (t[0] || memcmp(t + 1, name, len)) continue;
            uint32_t va = e->base + p->va + s->text + 1;
            while (s->use + 5 <= c->n) {
                const uint8_t *q = e->f + c->at + s->use++;
                if (q[0] == 0x68 && u32(q + 1) == va) return s->use + 4;
            }
        }
    }
    return 0;
}
/* The first instruction from `at` on that stores into the changing data: its address there, from the data's object on. */
static uint32_t stores_at(const Exe *e, uint32_t at) {
    const Part *c = &e->part[e->code], *d = &e->part[e->data];
    for (uint32_t i = at; i < at + AFTER && i + 6 <= c->n; i++) {
        const uint8_t *q = e->f + c->at + i;
        uint32_t to = 0;
        if (q[0] == 0xA2) to = u32(q + 1);
        else if (q[0] == 0x88 && ((q[1] & 0xC7) == 0x05 || ((q[1] & 0xC0) == 0x80 && (q[1] & 7) != 4))) to = u32(q + 2);
        to -= e->base + d->va;
        if (to < d->vn) return e->base + d->va + to;
    }
    return 0;
}
/* The first instruction from `at` on that stores into an object: how far into it. */
static uint32_t stores_into(const Exe *e, uint32_t at) {
    const Part *c = &e->part[e->code];
    for (uint32_t i = at; i < at + AFTER && i + 6 <= c->n; i++) {
        const uint8_t *q = e->f + c->at + i;
        if ((q[0] != 0x89 && q[0] != 0x88) || (q[1] & 0xC0) != 0x80 || (q[1] & 7) == 4) continue;
        uint32_t to = u32(q + 2);
        if (to < 0x2000) return to;
    }
    return 0;
}

typedef struct { const char *name; uint32_t offset; } Field;

/* Where the object starts that has these fields: every field names candidates, `need` fields must agree. 0 if not sure. */
static uint32_t agreed(const Exe *e, const Field *field, int fields, int need) {
    enum { MOST = 24 };
    uint32_t start[MOST], by[MOST] = { 0 };
    int n = 0, best = 0;
    for (int i = 0; i < fields; i++) {
        Search s = { 0 };
        for (uint32_t at; (at = next_use(e, field[i].name, &s));) {
            uint32_t to = stores_at(e, at), k = 0;
            if (to < field[i].offset) continue;
            to -= field[i].offset;
            while (k < (uint32_t)n && start[k] != to) k++;
            if (k == MOST) continue;
            if (k == (uint32_t)n) start[n++] = to;
            by[k] |= 1u << i;
        }
    }
    uint32_t found = 0;
    for (int k = 0; k < n; k++) {
        int votes = __builtin_popcount(by[k]);
        if (votes > best) best = votes, found = start[k];
        else if (votes == best) found = 0;
    }
    return best >= need ? found : 0;
}
static int lies_at(const Exe *e, Field f) {
    Search s = { 0 };
    for (uint32_t at; (at = next_use(e, f.name, &s));)
        if (stores_into(e, at) == f.offset) return 1;
    return 0;
}
/* "v2.4.4", alone in a text. */
static void version(const Exe *e, char out[12]) {
    out[0] = 0;
    for (size_t i = 0; i + 10 < e->n; i++) {
        const uint8_t *q = e->f + i;
        if (q[0] || q[1] != 'v' || q[2] < '0' || q[2] > '9' || q[3] != '.') continue;
        int k = 0;
        while (k < 8 && ((q[2 + k] >= '0' && q[2 + k] <= '9') || q[2 + k] == '.')) k++;
        if (k < 3 || k > 7 || q[2 + k]) continue;
        memcpy(out, q + 2, (size_t)k), out[k] = 0;
        return;
    }
}

const char *find(const uint8_t *exe, size_t n, Found *out) {
    static const Field map[] = { { "worldmap", 8004 }, { "finalmode", 8504 }, { "finalstretch", 8505 }, { "showtargets", 8585 }, { "showtrinkets", 8586 } };
    static const Field obj[] = { { "flags", 36 }, { "collect", 136 } };
    static const Field game[] = { { "deathcounts", 228 }, { "seconds", 244 }, { "hours", 252 }, { "totalflips", 1052 }, { "hardestroomdeaths", 1084 }, { "disabletemporaryaudiopause", 2746 } };
    Exe e = { .f = exe, .n = n };
    memset(out, 0, sizeof *out);
    const char *why = open_exe(&e);
    if (why) return why;
    version(&e, out->version);
    for (size_t i = 0; i < sizeof game / sizeof *game; i++)
        if (!lies_at(&e, game[i])) return "it keeps its numbers in another order";
    uint32_t m = agreed(&e, map, 5, 3), o = agreed(&e, obj, 2, 2);
    if (!m || !o) return "its map was not found in the program";
    out->map = m - e.base, out->obj = o - e.base;
    out->data = e.part[e.data].va, out->data_n = e.part[e.data].vn;
    return NULL;
}
