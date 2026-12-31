#include "ue.h"
#include "fields.h"
#include <stdio.h>
#include <string.h>

enum { INT, FLOAT, BYTE, BIT_, NAME, TEXT, OBJECT, CLASS, STRUCT, LIST };
#undef BIT
#define BIT BIT_
static const struct { const char *name; uint32_t size; } kind[] = {
    { "IntProperty", 4 }, { "FloatProperty", 4 }, { "ByteProperty", 1 }, { "BoolProperty", 4 }, { "NameProperty", 8 }, { "StrProperty", 12 },
    { "ObjectProperty", 4 }, { "ClassProperty", 4 }, { "StructProperty", 0 }, { "ArrayProperty", 12 },
};
static const char *const class_name[NCLASSES] = CLASS_NAMES;
static const struct { uint8_t cls, kind, row; const char *name; } field[NFIELDS] = {
#define F(cls, id, name, kind, row) { cls, kind, row, name },
    FIELDS(F)
#undef F
};

uint32_t ue_at[NFIELDS], ue_bit[NFIELDS];
static uint32_t end[NCLASSES];               /* of the last field */
static uint32_t base;
enum { UNASKED, ASKED, GOOD, BAD };
static uint8_t state[NCLASSES], seen[NFIELDS], tries[NCLASSES];
static uint32_t where[NCLASSES];             /* the class itself */
static uint32_t known[400], known_mask[400]; /* classes met so far, and which of ours each comes from */
static int nknown;
static int now = -1;                         /* the class being gone through */
static uint32_t cursor, walked;

void ue_setup(uint32_t module) {
    base = module, nknown = 0, now = -1;
    memset(state, 0, sizeof state), memset(where, 0, sizeof where), memset(end, 0, sizeof end), memset(tries, 0, sizeof tries);
    ue_forget_names();
}
void ue_forget(void) { /* another level: what was found stays, what was not gets another chance */
    nknown = 0, now = -1;
    for (int i = 0; i < NCLASSES; i++) if (state[i] != GOOD) state[i] = UNASKED, tries[i] = 0;
    ue_forget_names();
}
int ue_bad(int cls) { return state[cls] == BAD; }
uint32_t ue_end(int cls) { return end[cls]; }
int ue_same(const char *a, const char *b) {
    for (; *a && *b; a++, b++) if ((*a | 0x20) != (*b | 0x20)) return 0;
    return *a == *b;
}
float ue_float(const uint8_t *p) {
    float v;
    memcpy(&v, p, 4);
    return v;
}

void odd(const char *what, uint32_t value) {
    static struct { const char *what; int times; } said[40]; /* each has its own few lines, so that one can't use up all */
    size_t i = 0;
    while (i < 39 && said[i].what && strcmp(said[i].what, what)) i++;
    said[i].what = what;
    if (said[i].times++ < 4) plat_log("left out: %s, %d (%08x)", what, (int)value, value);
}

/* ------------------------------------------------------------------ names */
/* Names met lately, by their number. The game may use a number again after a level, so they are forgotten then, and now and then. */
#define NAMES_KEPT 4096u
#define NAMES_MS 30000u
static struct { uint32_t index; char text[60]; } kept[NAMES_KEPT];
static uint32_t kept_at, table, table_n; /* the list of names, read once a round */
void ue_forget_names(void) { memset(kept, 0, sizeof kept), table = 0, kept_at = plat_ms(); }
void ue_round(void) {
    table = 0;
    if (plat_ms() - kept_at >= NAMES_MS) ue_forget_names();
}

static int name_at(uint32_t index, char out[64]) {
    uint8_t h[8], raw[2 * 60] = { 0 };
    uint32_t entry, n = 0, room = sizeof raw;
    if (kept[index % NAMES_KEPT].text[0] && kept[index % NAMES_KEPT].index == index) return strcpy(out, kept[index % NAMES_KEPT].text), 1;
    if (!table) {
        if (!mem_read(base + NAMES_AT, h, 8)) return 0;
        table = g32(h), table_n = g32(h + 4);
    }
    if (table < 0x10000 || index >= table_n || !mem_u32(table + 4 * index, &entry) || entry < 0x10000) return 0;
    entry += 0x10;
    if (!mem_read(entry, raw, room)) { /* a name may be the last thing on its page */
        room = 0x1000 - (entry & 0xFFF);
        if (room >= sizeof raw || room < 4 || !mem_read(entry, raw, room)) return 0;
    }
    for (; n < 59 && 2 * n + 1 < room && g16(raw + 2 * n); n++) {
        uint32_t c = g16(raw + 2 * n);
        if (c < 0x20 || c > 0x7E) return 0;
        out[n] = (char)c;
    }
    out[n] = 0;
    if (!n || 2 * n + 1 >= room) return 0; /* its end was not there */
    kept[index % NAMES_KEPT].index = index, strcpy(kept[index % NAMES_KEPT].text, out);
    return 1;
}
int ue_name(const uint8_t *head, char out[64]) {
    if (!name_at(g32(head), out)) return 0;
    size_t n = strlen(out);
    if (g32(head + 4)) snprintf(out + n, 64 - n, "%u", g32(head + 4) - 1); /* "Room7" is Room and 8 */
    if (!strcmp(out, "None")) out[0] = 0;
    return 1;
}
int ue_name_of(uint32_t obj, char out[64]) {
    uint8_t head[8];
    return obj >= 0x10000 && mem_read(obj + OBJ_NAME, head, 8) && ue_name(head, out);
}

/* ------------------------------------------------------------------ classes */
/* which of our classes this one comes from, a bit for each; 0 also when it can't be read */
static uint32_t mask_of(uint32_t c) {
    uint32_t mask = 0, up = c;
    char name[64];
    for (int i = 0; i < nknown; i++) if (known[i] == c) return known_mask[i];
    for (int depth = 0; up && depth < 24; depth++) {
        int i = 0;
        while (depth && i < nknown && known[i] != up) i++;
        if (depth && i < nknown) { mask |= known_mask[i]; break; }
        if (!ue_name_of(up, name)) return 0;
        for (int k = 0; k < NCLASSES; k++) if (ue_same(name, class_name[k])) mask |= 1u << k, where[k] = up;
        if (!mem_u32(up + CLASS_SUPER, &up)) return 0;
    }
    if (nknown == (int)(sizeof known / sizeof *known)) nknown = 0;
    known[nknown] = c, known_mask[nknown++] = mask;
    return mask;
}
int ue_from(int cls, uint32_t c) { return c >= 0x10000 && mask_of(c) >> cls & 1; }
int ue_readable(uint32_t c) {
    if (c < 0x10000) return 0;
    mask_of(c);
    for (int i = 0; i < nknown; i++) if (known[i] == c) return 1;
    return 0;
}
int ue_class(int cls, uint32_t c) {
    if (!ue_from(cls, c)) return FAILED;
    if (state[cls] == UNASKED) state[cls] = ASKED;
    return state[cls] == GOOD ? SHOW : state[cls] == BAD ? FAILED : WAIT;
}

uint32_t ue_find_class(const uint8_t *head) {
    uint8_t o[OBJ_CLASS + 4 - OBJ_CHAIN];
    char is[64];
    uint32_t at;
    if (!mem_u32(base + HASH_AT + 4 * ((g32(head) ^ g32(head + 4)) % HASH_N), &at)) return 0;
    for (int i = 0; at >= 0x10000 && i < 600; i++, at = g32(o)) {
        if (!mem_read(at + OBJ_CHAIN, o, sizeof o)) return 0;
        if (!memcmp(o + (OBJ_NAME - OBJ_CHAIN), head, 8) && ue_name_of(g32(o + (OBJ_CLASS - OBJ_CHAIN)), is) && ue_same(is, "Class")) return at;
    }
    return 0;
}

/* 1: this is the field, and it is what fields.h says. 0: could not be read. -1: something else */
static int take(int i, const uint8_t *f) {
    char name[64];
    uint8_t in[FIELD_N];
    uint32_t at = g32(f + FIELD_AT), one = 1, size = g32(f + FIELD_SIZE);
    if (!ue_name_of(g32(f + OBJ_CLASS), name)) return 0;
    if (!ue_same(name, kind[field[i].kind].name) || at < OBJ_N || at > 0x2000) return -1;
    if (kind[field[i].kind].size && size != kind[field[i].kind].size) return -1;
    if (field[i].kind == LIST) {
        if (!mem_read(g32(f + FIELD_INNER), in, sizeof in)) return 0;
        if (g32(in + FIELD_SIZE) != field[i].row) return -1;
    }
    if (field[i].kind == BIT) {
        one = g32(f + FIELD_INNER);
        if (!one || one & (one - 1)) return -1;
    }
    ue_at[i] = at, ue_bit[i] = one;
    return 1;
}
/* The walk met something that can't be read. It starts again next time, but not for ever: the parts wait for it. */
static int start_again(void) {
    if (++tries[now] >= 5) state[now] = BAD, plat_log("layout: the fields of %s can't be read", class_name[now]);
    now = -1;
    return 1;
}
int ue_find(int most) {
    uint8_t f[FIELD_N];
    char name[64];
    while (most > 0) {
        if (now < 0) {
            for (int k = 0; k < NCLASSES && now < 0; k++) if (state[k] == ASKED) now = k;
            if (now < 0) return 0;
            memset(seen, 0, sizeof seen), walked = 0, most--;
            if (!mem_u32(where[now] + CLASS_FIELDS, &cursor)) return start_again();
        }
        size_t left = 0;
        for (size_t i = 0; i < NFIELDS; i++) left += field[i].cls == now && !seen[i];
        for (; cursor && left && most > 0 && walked < 6000; walked++, most--) {
            int whole = mem_read(cursor, f, sizeof f); /* a constant or a function is shorter than a field */
            if (!whole && !mem_read(cursor, f, FIELD_NEXT + 4)) return start_again();
            if (whole && ue_name(f + OBJ_NAME, name))
                for (size_t i = 0; i < NFIELDS; i++) {
                    if (field[i].cls != now || seen[i] || !ue_same(name, field[i].name)) continue;
                    int r = take((int)i, f);
                    if (!r) return start_again();
                    if (r > 0) seen[i] = 1, left--;
                    else plat_log("layout: %s.%s is something else than expected", class_name[now], name);
                }
            cursor = g32(f + FIELD_NEXT);
        }
        if (cursor && left && walked < 6000) return 1;
        state[now] = GOOD, end[now] = OBJ_N;
        for (size_t i = 0; i < NFIELDS; i++) {
            if (field[i].cls != now) continue;
            if (!seen[i]) { state[now] = BAD, plat_log("layout: no %s.%s", class_name[now], field[i].name); continue; }
            uint32_t n = i == SLOTS ? 4 * SLOTS_MOST : i == TRACKS ? 4 * NTRACKS : i == TRACK_WORN ? 8 * TRACK_MOST : kind[field[i].kind].size;
            if (!n) n = 12;
            if (ue_at[i] + n > end[now]) end[now] = ue_at[i] + n;
        }
        if (state[now] == GOOD) plat_log("layout: %s found, up to %x, after %u fields", class_name[now], end[now], walked);
        now = -1;
    }
    return 1;
}

static int whole(int cls, uint32_t obj, uint8_t *out, uint32_t room) {
    if (end[cls] > room) return odd(class_name[cls], end[cls]), FAILED; /* larger than there is room for */
    return obj >= 0x10000 && mem_read(obj, out, end[cls]) ? SHOW : FAILED;
}
int ue_object(int cls, uint32_t obj, uint8_t *out, uint32_t room) {
    uint32_t c;
    if (state[cls] == GOOD) { /* in one go: its class is in what is read */
        int r = whole(cls, obj, out, room);
        return r == SHOW ? ue_class(cls, g32(out + OBJ_CLASS)) : r;
    }
    if (obj < 0x10000 || !mem_u32(obj + OBJ_CLASS, &c)) return FAILED;
    int r = ue_class(cls, c);
    return r == SHOW ? whole(cls, obj, out, room) : r;
}
int ue_defaults(int cls, uint32_t class_ptr, uint8_t *out, uint32_t room) {
    uint32_t values;
    int r = ue_class(cls, class_ptr);
    if (r != SHOW) return r;
    return mem_u32(class_ptr + CLASS_DEFAULTS, &values) ? whole(cls, values, out, room) : FAILED;
}

/* ------------------------------------------------------------------ texts and lists */
int ue_text(const uint8_t *head, char *out, uint32_t size) {
    static uint8_t w[2 * 3000];
    uint32_t at = g32(head), n = g32(head + 4), room = g32(head + 8), k = 0;
    out[0] = 0;
    if (n <= 1 && !(n && !at)) return 1; /* empty */
    if (at < 0x10000 || n > room || n > 40000) return 0;
    if (n > sizeof w / 2) n = sizeof w / 2;
    if (!mem_read(at, w, 2 * n)) return 0;
    for (uint32_t i = 0; i < n; i++) {
        uint32_t c = g16(w + 2 * i);
        if (!c) break;
        if (c >= 0xD800 && c < 0xDC00 && i + 1 < n && (g16(w + 2 * i + 2) & 0xFC00) == 0xDC00) c = 0x10000 + ((c & 0x3FF) << 10) + (g16(w + 2 * ++i) & 0x3FF);
        else if (c >= 0xD800 && c < 0xE000) c = 0xFFFD;
        if (c == '\\' && i + 1 < n && g16(w + 2 * i + 2) == 'n') c = '\n', i++;
        if (c == '\n') c = 0x2029;
        if (c < 0x20 || c == 0x7F) c = ' ';
        if (c == ' ' && (!k || out[k - 1] == ' ')) continue;
        uint32_t len = c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
        if (k + len >= size) break;
        if (len == 1) out[k++] = (char)c;
        else {
            out[k++] = (char)((len == 2 ? 0xC0 : len == 3 ? 0xE0 : 0xF0) | c >> 6 * (len - 1));
            for (uint32_t s = len - 1; s--;) out[k++] = (char)(0x80 | (c >> 6 * s & 0x3F));
        }
    }
    while (k && out[k - 1] == ' ') k--;
    out[k] = 0;
    return 1;
}
int ue_list(const uint8_t *head, int most, uint32_t *at) {
    int n = (int)g32(head + 4), room = (int)g32(head + 8);
    *at = g32(head);
    if (n < 0 || n > room || (n && *at < 0x10000)) return -1;
    if (n > most) return odd("a list longer than expected", (uint32_t)n), most;
    return n;
}
