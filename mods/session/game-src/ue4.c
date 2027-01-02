#include "ue4.h"
#include "fields.h"
#include <stdio.h>
#include <string.h>

static uint64_t base, names, objects;      /* the program, the pool of names, the table of objects */
static uint32_t base_size;
uint32_t ue_reads, ue_ms;
int ue_read(uint64_t va, void *out, uint32_t n) {
    uint32_t began = plat_ms();
    int good = (mem_read)(va, out, n);
    ue_reads++, ue_ms += plat_ms() - began;
    return good;
}

/* ------------------------------------------------------------------ what never changes is read by the page and kept */
#define PAGE 4096u
#define NPAGES 256u
#ifndef PAGE_MS
#define PAGE_MS 30000u     /* then it is read again: what lay there may be gone */
#endif
static struct { uint64_t at; uint32_t ms; uint8_t b[PAGE]; } page[NPAGES];

int ue_still(uint64_t va, void *out, uint32_t n) {
    uint8_t *o = out;
    if (!ue_ptr(va)) return 0;
    while (n) {
        uint64_t at = va & ~(uint64_t)(PAGE - 1);
        uint32_t in = (uint32_t)(va - at), k = PAGE - in < n ? PAGE - in : n, i = (uint32_t)(at / PAGE) % NPAGES;
        if (page[i].at != at || plat_ms() - page[i].ms > PAGE_MS) {
            page[i].at = 0;
            if (!mem_read(at, page[i].b, PAGE)) return mem_read(va, o, n);
            page[i].at = at, page[i].ms = plat_ms();
        }
        memcpy(o, page[i].b + in, k);
        va += k, o += k, n -= k;
    }
    return 1;
}
static uint64_t still_ptr(uint64_t va) { uint8_t b[8]; return ue_still(va, b, 8) ? g64(b) : 0; }

/* ------------------------------------------------------------------ names */
static struct { uint32_t id; char s[64]; } met[512]; /* they never change while the game runs */
/* One out of the pool, or 0: it could not be read, or is longer than the room and may not be `cut` */
static int from_pool(uint32_t id, char *out, uint32_t room, int cut) {
    uint8_t h[2], s[512];
    uint64_t block = id >> 16 < 8192 ? still_ptr(names + NAMES_BLOCKS + 8ull * (id >> 16)) : 0, at = block + 2ull * (id & 0xFFFF);
    if (!ue_ptr(block)) { page[((names + NAMES_BLOCKS + 8ull * (id >> 16)) / PAGE) % NPAGES].at = 0; return 0; } /* a new block may be there next time */
    if (!ue_still(at, h, 2)) return 0;
    uint32_t n = g16(h) >> 6, wide = h[0] & 1;
    if (cut && n >= room) n = room - 1;
    if (!n) page[(at / PAGE) % NPAGES].at = 0;      /* written after the page was kept */
    if (!n || n >= room || n << wide > sizeof s || !ue_still(at + 2, s, n << wide)) return 0;
    for (uint32_t i = 0; i < n; i++) {
        uint32_t c = wide ? g16(s + 2 * i) : s[i];
        out[i] = c >= 0x20 && c < 0x7F ? (char)c : '?';
    }
    return out[n] = 0, 1;
}
int ue_long_name(const uint8_t *fname, char *out, uint32_t room) { return out[0] = 0, names && from_pool(g32(fname), out, room, 0); }
int ue_name(const uint8_t *fname, char out[64]) {
    uint32_t id = g32(fname), number = g32(fname + 4), k = (id ^ id >> 9) % 512;
    out[0] = 0;
    if (!names) return 0;
    if (!met[k].s[0] || met[k].id != id) {
        met[k].s[0] = 0;
        if (!from_pool(id, met[k].s, 64, 1)) return met[k].s[0] = 0;
        met[k].id = id;
    }
    if (number) snprintf(out, 64, "%.50s_%u", met[k].s, number - 1);
    else memcpy(out, met[k].s, 64);
    return 1;
}
int ue_name_of(uint64_t obj, char out[64]) {
    uint8_t n[8];
    return out[0] = 0, ue_ptr(obj) && mem_read(obj + OBJ_NAME, n, 8) && ue_name(n, out);
}

/* ------------------------------------------------------------------ classes and their fields */
typedef struct { uint64_t cls, yes, no; } Kin; /* by the class of a thing: which classes of the table it comes from */
static const char *const class_name[] = CLASS_NAMES;
static const struct { uint8_t cls, kind; const char *name; } field[] = {
#define F_ROW(cls, id, name, kind) { cls, kind, name },
    FIELDS(F_ROW)
};
uint32_t ue_at[NFIELDS], ue_bit[NFIELDS];
static uint64_t row_of[NFIELDS]; /* of a list: the field that describes its rows */
static Kin kin[64];
static uint64_t owner[NCLASSES]; /* the class the fields were found for */
static uint32_t ends[NCLASSES];
static uint8_t wrong[NCLASSES];  /* a field of it is not as fields.h says */
static uint64_t told;  /* which fields the log says are missing */

static uint64_t above(uint64_t cls, const char *name) { /* `cls` or what it comes from, by its name */
    char s[64];
    uint8_t n[8];
    for (int i = 0; i < 24 && ue_ptr(cls); i++) {
        if (!ue_still(cls + OBJ_NAME, n, 8) || !ue_name(n, s)) return 0;
        if (!strcmp(s, name)) return cls;
        cls = still_ptr(cls + CLASS_SUPER);
    }
    return 0;
}
_Static_assert(NFIELDS <= 64 && NCLASSES <= 64, "a bit for each");
int ue_is(uint64_t obj, const char *cls) {
    uint8_t c[8];
    return ue_ptr(obj) && mem_read(obj + OBJ_CLASS, c, 8) && above(g64(c), cls) != 0;
}
static int kind_fits(const uint8_t *f, int want) {
    static const char *const kinds[NKINDS][2] = KIND_NAMES;
    static const uint8_t sizes[NKINDS] = KIND_SIZES;
    uint8_t n[8];
    char s[64];
    if (!ue_still(g64(f + FIELD_KIND), n, 8) || !ue_name(n, s)) return 0;
    return (!strcmp(s, kinds[want][0]) || (kinds[want][1] && !strcmp(s, kinds[want][1]))) && g32(f + FIELD_SIZE) == sizes[want];
}
/* The fields of `cls` in the list of this class. 0: one could not be read, or is not as expected */
static int fields_in(int cls, uint64_t from, uint64_t *found) {
    uint8_t f[FIELD_HEAD];
    char s[64];
    int left = 2000;
    for (uint64_t p = still_ptr(from + CLASS_FIELDS); ue_ptr(p) && left; p = g64(f + FIELD_NEXT), left--) {
        if (!ue_still(p, f, sizeof f) || !ue_name(f + FIELD_NAME, s)) return 0;
        for (int i = 0; i < NFIELDS; i++) {
            if (field[i].cls != cls || (*found >> i & 1) || strcmp(s, field[i].name)) continue;
            uint32_t at = g32(f + FIELD_AT);
            if (!kind_fits(f, field[i].kind) || (at < OBJ_HEAD && cls != STEP) || at > 0x4000) {
                if (!(told >> i & 1)) plat_log("field %s.%s: another kind, or at %x", class_name[cls], s, at);
                return told |= 1ull << i, wrong[cls] = 1, 0;
            }
            if (field[i].kind == LIST) row_of[i] = g64(f + FIELD_ROW);
            if (field[i].kind == BIT) at += f[FIELD_BIT + 1], ue_bit[i] = f[FIELD_BIT + 3];
            static const uint8_t sizes[NKINDS] = KIND_SIZES;
            ue_at[i] = at, *found |= 1ull << i;
            if (at + sizes[field[i].kind] > ends[cls]) ends[cls] = at + sizes[field[i].kind];
            static uint32_t said[NFIELDS]; /* they are looked up again with every start of a level */
            if (said[i] != at) said[i] = at, plat_log("field %s.%s: %x", class_name[cls], s, at);
        }
    }
    return left > 0;
}
static int learn(int cls, uint64_t of) {
    uint64_t at = above(of, class_name[cls]);
    uint64_t found = 0, want = 0;
    if (!at) return FAILED;
    for (int i = 0; i < NFIELDS; i++) if (field[i].cls == cls) want |= 1ull << i;
    ends[cls] = OBJ_HEAD;
    if (!fields_in(cls, at, &found)) return FAILED;
    if (found != want) {
        for (int i = 0; i < NFIELDS; i++) if ((want & ~found) >> i & 1) {
            if (!(told >> i & 1)) plat_log("field %s.%s: not there", class_name[cls], field[i].name);
            told |= 1ull << i, wrong[cls] = 1;
        }
        return FAILED;
    }
    owner[cls] = at;
    return WAIT;
}
/* The rows of a list whose own field is known: what they are, and how many bytes each takes */
int ue_row(int cls, int list, uint32_t *size) {
    static uint32_t bytes[NCLASSES];
    uint8_t f[FIELD_HEAD];
    uint64_t found = 0, want = 0;
    if (!owner[cls]) {
        if (!row_of[list] || !ue_still(row_of[list], f, sizeof f)) return FAILED;
        for (int i = 0; i < NFIELDS; i++) if (field[i].cls == cls) want |= 1ull << i;
        ends[cls] = 0;
        int left = 8;
        for (uint64_t at = g64(f + FIELD_ROW); ue_ptr(at) && found != want && left--; at = still_ptr(at + CLASS_SUPER)) if (!fields_in(cls, at, &found)) return FAILED;
        bytes[cls] = g32(f + FIELD_SIZE);
        if (found != want || bytes[cls] < ends[cls] || bytes[cls] > 0x1000) {
            if (!wrong[cls]) plat_log("rows of %s: not as expected", field[list].name);
            return wrong[cls] = 1, FAILED;
        }
        owner[cls] = g64(f + FIELD_ROW);
    }
    return *size = bytes[cls], SHOW;
}
static int is_one(int cls, uint64_t of) {
    Kin *k = &kin[(of >> 4 ^ of >> 11) % 64];
    if (k->cls != of) *k = (Kin){ of, 0, 0 };
    if (k->yes >> cls & 1) return SHOW;
    if (k->no >> cls & 1) return FAILED;
    uint64_t at = above(of, class_name[cls]);
    if (at == owner[cls]) return k->yes |= 1ull << cls, SHOW;
    if (at) return learn(cls, of);
    /* it is none of these, or its class could not be read: kept only when it is known to be another */
    if (above(of, "Object")) k->no |= 1ull << cls;
    return FAILED;
}
static int object(int cls, int other, uint64_t obj, uint8_t *out, uint32_t room, int (*get)(uint64_t, void *, uint32_t)) {
    uint8_t c[8];
    int news = !owner[cls] || ends[cls] > room ? cls : other;
    memset(out, 0, OBJ_HEAD);
    if (!ue_ptr(obj)) return FAILED;
    if (!owner[news] || ends[news] > room) {
        int r = get(obj + OBJ_CLASS, c, 8) ? learn(news, g64(c)) : FAILED;
        if (r != WAIT || ends[news] <= room) return r;
        if (!wrong[news]) plat_log("%s: its fields go on to %x, and there is room for %x", class_name[news], ends[news], room);
        return wrong[news] = 1, FAILED; /* asking again would not help */
    }
    if (!get(obj, out, ends[cls] > ends[other] ? ends[cls] : ends[other])) return memset(out, 0, OBJ_HEAD), FAILED;
    int r = is_one(cls, g64(out + OBJ_CLASS));
    return r == SHOW && other != cls ? is_one(other, g64(out + OBJ_CLASS)) : r;
}
int ue_object(int cls, uint64_t obj, uint8_t *out, uint32_t room) { return object(cls, cls, obj, out, room, ue_read); }
int ue_both(int cls, int other, uint64_t obj, uint8_t *out, uint32_t room) { return object(cls, other, obj, out, room, ue_read); }
int ue_kept(int cls, uint64_t obj, uint8_t *out, uint32_t room) { return object(cls, cls, obj, out, room, ue_still); }
int ue_odd(int from, int to) {
    for (int i = from; i <= to; i++) if (wrong[i]) return 1;
    return 0;
}
int ue_bad(void) { return ue_odd(0, WORLD - 1); }
int ue_kind(uint64_t cls, const char *const *list, int n) {
    char s[64];
    uint8_t b[8];
    for (int i = 0; i < 24 && ue_ptr(cls); i++) {
        if (!ue_still(cls + OBJ_NAME, b, 8) || !ue_name(b, s)) return -1;
        for (int k = 0; k < n; k++) if (!strcmp(s, list[k])) return k;
        if (!strcmp(s, "Object")) return n;
        cls = still_ptr(cls + CLASS_SUPER);
    }
    return -1;
}
void ue_afresh(void) { for (uint32_t i = 0; i < NPAGES; i++) page[i].at = 0; }
void ue_forget(void) {
    memset(kin, 0, sizeof kin), memset(owner, 0, sizeof owner);
    memset(wrong, 0, sizeof wrong), ue_afresh();
}

/* ------------------------------------------------------------------ lists, numbers and texts */
void ue_copy(char *to, size_t room, const char *s) {
    size_t n = strlen(s);
    if (n >= room) for (n = room - 1; n && ((uint8_t)s[n] & 0xC0) == 0x80;) n--;
    memcpy(to, s, n), to[n] = 0;
}
float ue_float(const uint8_t *p) { float f; uint32_t v = g32(p); memcpy(&f, &v, 4); return f; }
int ue_list(const uint8_t *list, uint32_t most, uint64_t *at) {
    uint32_t n = g32(list + 8), room = g32(list + 12);
    *at = g64(list);
    if (!n) return 0;
    return n > room || room > 1u << 20 || !ue_ptr(*at) ? -1 : (int)(n < most ? n : most);
}
#define WORDS_MOST 700
/* A string of the engine: where, how long with its end, how much room. 0: that is none */
int ue_words(const uint8_t *s, char *out, size_t room) {
    uint8_t w[2 * WORDS_MOST];
    uint32_t n = g32(s + 8), have = g32(s + 12);
    size_t to = 0;
    if (n < 2 || n > WORDS_MOST || have < n || have > 4096 || !ue_ptr(g64(s)) || !ue_still(g64(s), w, 2 * n) || g16(w + 2 * (n - 1))) return 0;
    for (uint32_t i = 0; i + 1 < n; i++) {
        uint32_t c = g16(w + 2 * i);
        if (c == '\n' || c == '\r' || c == '\t') c = ' ';
        if (c < 0x20) return 0;
        if (c >= 0xD800 && c < 0xDC00 && i + 2 < n && (g16(w + 2 * i + 2) & 0xFC00) == 0xDC00) c = 0x10000 + ((c - 0xD800) << 10) + (g16(w + 2 * i + 2) - 0xDC00), i++;
        else if (c >= 0xD800 && c < 0xE000) return 0;
        if (to + 5 > room) break;
        if (c < 0x80) out[to++] = (char)c;
        else if (c < 0x800) out[to++] = (char)(0xC0 | c >> 6), out[to++] = (char)(0x80 | (c & 63));
        else if (c < 0x10000) out[to++] = (char)(0xE0 | c >> 12), out[to++] = (char)(0x80 | (c >> 6 & 63)), out[to++] = (char)(0x80 | (c & 63));
        else out[to++] = (char)(0xF0 | c >> 18), out[to++] = (char)(0x80 | (c >> 12 & 63)), out[to++] = (char)(0x80 | (c >> 6 & 63)), out[to++] = (char)(0x80 | (c & 63));
    }
    out[to] = 0;
    return to > 0;
}
/* A text points at its data, which comes out of a table of strings, or points at the string (a translated one; its source is there too) or holds it. */
int ue_text(const uint8_t *ftext, char *out, size_t room) {
    uint8_t d[0x58], s[16];
    uint64_t data = g64(ftext);
    uint32_t n = sizeof d;
    out[0] = 0;
    if (!ue_ptr(data)) return 0;
    while (!mem_read(data, d, n)) if ((n -= 8) < 0x28) return 0;
    for (uint32_t at = 8; at + 8 <= n; at += 8) { /* out of a table of strings? */
        uint8_t k[KEY_ENTRY + 8], e[ENTRY_SHOWN + 8], t[8];
        uint64_t p = g64(d + at), entry;
        if (!ue_ptr(p) || (p & 7) || !mem_read(p, k, sizeof k) || g64(k) != p || !ue_ptr(entry = g64(k + KEY_ENTRY)) || (entry & 7)) continue;
        if (!mem_read(entry, e, sizeof e) || !ue_ptr(g64(e)) || !mem_read(g64(e), t, 8) || g64(t) != g64(e)) continue;
        if (ue_ptr(g64(e + ENTRY_SHOWN)) && mem_read(g64(e + ENTRY_SHOWN), s, sizeof s) && ue_words(s, out, room)) return 1;
        return ue_words(e + ENTRY_SOURCE, out, room);
    }
    for (uint32_t at = 8; at + 8 <= n; at += 8) {
        uint64_t p = g64(d + at);
        if (!ue_ptr(p) || (p & 7) || (p >= base && p < base + base_size)) continue;
        if (mem_read(p, s, sizeof s) && ue_words(s, out, room)) return 1;
    }
    for (uint32_t at = 8; at + 16 <= n; at += 8) if (ue_words(d + at, out, room)) return 1;
    return 0;
}

/* ------------------------------------------------------------------ the two tables, by their shape in the program's own data */
#define CHUNK 65536u
#define OVERLAP 0x800u
static struct { uint64_t at; uint32_t size; } part[16];
static int nparts, in_part;
static uint32_t in_at;

static int is_names(const uint8_t *p, uint32_t room) {
    uint32_t last = g32(p + 8), full = g32(p + 12);
    uint8_t h[20];
    if (last > 1024 || !full || full > 0x20000 || (full & 1) || !ue_ptr(g64(p + 16)) || (g64(p + 16) & 15)) return 0;
    for (uint32_t i = 1; i <= last && 24 + 8 * i <= room; i++) if (!ue_ptr(g64(p + 16 + 8 * i))) return 0;
    if (32 + 8 * last <= room && g64(p + 24 + 8 * last)) return 0;
    return mem_read(g64(p + 16), h, sizeof h) && g16(h) >> 6 == 4 && !(h[0] & 1) && !memcmp(h + 2, "None", 4) && g16(h + 6) >> 6 == 12 && !memcmp(h + 8, "ByteProperty", 12);
}
static int is_objects(const uint8_t *p) {
    uint32_t most = g32(p + 16), n = g32(p + 20), pieces = g32(p + 24), have = g32(p + 28);
    uint8_t b[2 * TABLE_ROW];
    if (!most || n > most || n < 32 || pieces > 4096 || !have || have > pieces || pieces != (most + TABLE_PIECE - 1) / TABLE_PIECE) return 0;
    if ((n + TABLE_PIECE - 1) / TABLE_PIECE > have || !ue_ptr(g64(p)) || !mem_read(g64(p), b, 8) || !mem_read(g64(b), b, sizeof b)) return 0;
    for (uint32_t i = 0; i < 2; i++) {
        uint32_t index;
        if (!ue_ptr(g64(b + i * TABLE_ROW)) || !mem_u32(g64(b + i * TABLE_ROW) + OBJ_INDEX, &index) || index != i) return 0;
    }
    return 1;
}
static int parts_look(void) {
    uint8_t d[0x40], h[24], s[40];
    nparts = in_part = 0, in_at = 0;
    if (!mem_read(base, d, sizeof d) || !mem_read(base + g32(d + 0x3C), h, sizeof h)) return 0;
    uint32_t n = g16(h + 6), at = g32(d + 0x3C) + 24 + g16(h + 20);
    for (uint32_t i = 0; i < n && i < 96 && nparts < 16; i++) {
        if (!mem_read(base + at + 40 * i, s, sizeof s)) return 0;
        uint32_t size = g32(s + 8), from = g32(s + 12);
        if (g32(s + 36) >> 31 && size >= 64 && from < base_size && size <= base_size - from) part[nparts].at = base + from, part[nparts++].size = size;
    }
    return nparts > 0;
}
int ue_tables(void) {
    static uint8_t b[CHUNK + OVERLAP];
    if (names && objects) return SHOW;
    if (!nparts && !parts_look()) return FAILED;
    if (in_part == nparts) return nparts = 0, FAILED;
    uint32_t left = part[in_part].size - in_at, n = left < sizeof b ? left : (uint32_t)sizeof b, step = left < CHUNK ? left : CHUNK;
    int good = mem_read(part[in_part].at + in_at, b, n);
    for (uint32_t i = 0; good && i < step && i + 48 <= n; i += 8) {
        uint64_t at = part[in_part].at + in_at + i;
        if (!names && is_names(b + i, n - i)) names = at, plat_log("names: at %llx", (unsigned long long)(at - base));
        if (!objects && is_objects(b + i)) objects = at, plat_log("objects: at %llx, %u of them", (unsigned long long)(at - base), g32(b + i + 20));
    }
    if ((in_at += step) >= part[in_part].size) in_part++, in_at = 0;
    return names && objects ? SHOW : WAIT;
}

/* ------------------------------------------------------------------ the game instance, among all objects */
static uint32_t walk_from, walk_i, walk_n;  /* started behind those the engine never frees: the instance is made right after them */
static int walking;
#define WALK_ONCE 32u      /* rows in one step: each may be a page of its own */
uint32_t ue_objects(void) { uint32_t n = 0; return objects && mem_u32(objects + 20, &n) ? n : 0; }

uint32_t ue_rows(uint32_t from, uint64_t *out, uint32_t most) {
    uint8_t rows[TABLE_ROW * 128], b[8];
    uint32_t all = ue_objects(), n = most < 128 ? most : 128;
    if (from >= all) return 0;
    if (from % TABLE_PIECE + n > TABLE_PIECE) n = TABLE_PIECE - from % TABLE_PIECE;
    if (from + n > all) n = all - from;
    if (!mem_read(objects, b, 8) || !mem_read(g64(b) + 8ull * (from / TABLE_PIECE), b, 8) || !mem_read(g64(b) + (uint64_t)TABLE_ROW * (from % TABLE_PIECE), rows, n * TABLE_ROW)) return 0;
    for (uint32_t k = 0; k < n; k++) out[k] = g64(rows + k * TABLE_ROW);
    return n;
}

int ue_instance(uint64_t *out) {
    static uint64_t not_it[4096];            /* classes that were looked at */
    uint8_t o[OBJ_HEAD];
    uint64_t rows[WALK_ONCE];
    if (!walking) {
        walk_n = ue_objects(), walk_i = 0, walking = 1;
        if (!mem_u32(objects - 16, &walk_from) || walk_from >= walk_n) walk_from = 0;
        memset(not_it, 0, sizeof not_it);
        plat_log("game instance: looking through %u objects from number %u", walk_n, walk_from);
    }
    if (walk_i >= walk_n) return walking = 0, FAILED;
    uint32_t i = (walk_from + walk_i) % walk_n, n = ue_rows(i, rows, walk_n - i < WALK_ONCE ? walk_n - i : WALK_ONCE);
    walk_i += n ? n : WALK_ONCE;
    for (uint32_t k = 0; k < n; k++) {
        uint64_t p = rows[k];
        if (!ue_ptr(p) || !ue_still(p, o, sizeof o) || g32(o + OBJ_INDEX) != i + k || (g32(o + OBJ_FLAGS) & FLAG_DEFAULTS)) continue;
        uint64_t cls = g64(o + OBJ_CLASS), *slot = &not_it[(cls >> 4 ^ cls >> 13) % 4096];
        if (*slot == cls) continue;
        if (above(cls, class_name[INSTANCE])) return walking = 0, *out = p, plat_log("game instance: number %u, after %u", i + k, walk_i), SHOW;
        *slot = cls;
    }
    return WAIT;
}

void ue_setup(uint64_t module, uint32_t size) {
    base = module, base_size = size, names = objects = 0, nparts = 0, walking = 0, told = 0;
    memset(met, 0, sizeof met);
    ue_forget();
}
