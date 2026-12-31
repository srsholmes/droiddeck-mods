#include "ue.h"
#include "addr.h"
#include <stdio.h>
#include <string.h>

static uint32_t base;
static const char *const class_name[NCLASSES] = CLASS_NAMES;
static const struct { uint8_t cls; const char *name; uint32_t at; } field[] = {
#define F(cls, id, name, at) { cls, name, at },
    FIELDS(F)
#undef F
};
#define NFIELDS (sizeof field / sizeof *field)

enum { UNASKED, ASKED, GOOD, BAD };
static uint8_t state[NCLASSES], seen[NFIELDS];
static uint32_t where[NCLASSES];             /* the class itself */
static uint32_t known[512], known_mask[512]; /* class pointers met so far, and which of ours each comes from */
static int nknown;
/* Names read so far, by their number. The game may give a number to another name when it loads, so ue_forget() empties it. */
static struct { uint32_t which; char s[64]; } names[2048]; /* which: the number and one more */
int ue_cost;
static int now = -1;                         /* the class being checked */
static uint32_t cursor, walked;

void ue_setup(uint32_t module) {
    base = module, now = -1, ue_forget();
    memset(state, 0, sizeof state), memset(where, 0, sizeof where);
}

void odd(const char *what, uint32_t value) {
    static struct { const char *what; int times; } said[40]; /* each has its own few lines, so that one can't use up all */
    size_t i = 0;
    while (i < 39 && said[i].what && strcmp(said[i].what, what)) i++;
    said[i].what = what;
    if (said[i].times++ < 4) plat_log("left out: %s, %d (%08x)", what, (int)value, value);
}

int ue_same(const char *a, const char *b) {
    for (; *a && *b; a++, b++) if ((*a >= 'A' && *a <= 'Z' ? *a | 0x20 : *a) != (*b >= 'A' && *b <= 'Z' ? *b | 0x20 : *b)) return 0;
    return *a == *b;
}
int ue_default(uint32_t c, uint32_t at, void *out, uint32_t n) {
    uint8_t h[8];
    return c >= 0x10000 && mem_read(c + CLASS_DEFAULTS, h, 8) && g32(h) >= 0x10000 && at + n <= g32(h + 4) && mem_read(g32(h) + at, out, n);
}

static int name_read(uint32_t index, char out[64]) {
    uint8_t h[8];
    uint32_t entry;
    uint8_t raw[128] = { 0 };
    if (!mem_read(base + NAMES_AT, h, 8) || index >= g32(h + 4) || !mem_u32(g32(h) + 4 * index, &entry)) return 0;
    if (!mem_read(entry + 0x10, raw, 126)) /* a short one may be the last thing that can be read: then in small steps up to its end */
        for (uint32_t at = 0; at < 126; at += 2) {
            if (!mem_read(entry + 0x10 + at, raw + at, 2)) return 0;
            if (!g16(raw + at)) break;
        }
    int n = 0;
    for (uint32_t c; n < 63 && (c = g16(raw + 2 * n)); n++) {
        if (c < 0x20 || c > 0x7E) return 0;
        out[n] = (char)c;
    }
    out[n] = 0;
    return n != 0;
}
static int name_of(uint32_t index, char out[64]) {
    size_t slot = index % 2048;
    for (int i = 0; i < 8 && names[slot].which; i++, slot = (slot + 1) % 2048)
        if (names[slot].which == index + 1) return strcpy(out, names[slot].s), 1;
    ue_cost++;
    if (!name_read(index, out)) return 0;
    return names[slot].which = index + 1, strcpy(names[slot].s, out), 1;
}
static int whole_name(int (*of)(uint32_t, char *), const uint8_t *head, char out[64]) {
    if (!of(g32(head), out)) return 0;
    size_t n = strlen(out);
    if (g32(head + 4)) snprintf(out + n, 64 - n, "%u", g32(head + 4) - 1);
    return 1;
}
int ue_name(const uint8_t *head, char out[64]) { return whole_name(name_of, head, out); }
int ue_name_now(const uint8_t *head, char out[64]) { return whole_name(name_read, head, out); }
int ue_class_name(uint32_t c, char out[64]) {
    uint32_t index;
    return mem_u32(c + OBJ_NAME, &index) && name_of(index, out);
}

uint32_t ue_class(const uint8_t *head) {
    uint8_t o[OBJ_CLASS + 4 - OBJ_CHAIN];
    char is[64];
    uint32_t at;
    if (!mem_u32(base + HASH_AT + 4 * ((g32(head) ^ g32(head + 4)) % HASH_N), &at)) return 0;
    for (int i = 0; at >= 0x10000 && i < 600; i++, at = g32(o)) { /* 27 on average */
        if (!mem_read(at + OBJ_CHAIN, o, sizeof o)) return 0;
        if (!memcmp(o + (OBJ_NAME - OBJ_CHAIN), head, 8) && ue_class_name(g32(o + (OBJ_CLASS - OBJ_CHAIN)), is) && ue_same(is, "Class")) return at;
    }
    return 0;
}

/* which of our classes this one comes from, a bit for each; 0 also when it can't be read */
static uint32_t mask_of(uint32_t c) {
    struct { uint32_t at, own; } way[24]; /* up to the first one that is known */
    uint32_t mask = 0, up = c;
    int n = 0, met = 0;
    for (; up && !met && n < 24; n++) {
        uint8_t o[CLASS_SUPER + 4 - OBJ_NAME];
        char name[64];
        for (int i = 0; i < nknown && !met; i++) if (known[i] == up) mask = known_mask[i], met = 1;
        if (met) break;
        if (!mem_read(up + OBJ_NAME, o, sizeof o) || !name_of(g32(o), name)) return 0;
        way[n].at = up, way[n].own = 0;
        for (int k = 0; k < NCLASSES; k++) if (ue_same(name, class_name[k])) way[n].own |= 1u << k, where[k] = up;
        up = g32(o + (CLASS_SUPER - OBJ_NAME));
    }
    while (n--) {
        mask |= way[n].own;
        if (nknown == (int)(sizeof known / sizeof *known)) nknown = 0;
        known[nknown] = way[n].at, known_mask[nknown++] = mask;
    }
    return mask;
}
int ue_is(int cls, uint32_t c) {
    static uint32_t strange[12];
    static int nstrange;
    char name[64];
    if (c < 0x10000) return 0;
    if (!(mask_of(c) >> cls & 1)) {
        for (int i = 0; i < nstrange; i++) if (strange[i] == c) return 0;
        if (nstrange < 12 && ue_class_name(c, name)) strange[nstrange++] = c, plat_log("layout: a %s where a %s was expected", name, class_name[cls]);
        return 0;
    }
    if (state[cls] == UNASKED) state[cls] = ASKED;
    return state[cls] == GOOD;
}
int ue_from(int cls, uint32_t c) { return c >= 0x10000 && mask_of(c) >> cls & 1; }
void ue_forget(void) { nknown = 0, memset(names, 0, sizeof names); }
int ue_bad(int cls) { return state[cls] == BAD; }

int ue_asked(void) {
    for (int k = 0; k < NCLASSES; k++) if (state[k] == ASKED) return 1;
    return 0;
}
int ue_check(int most) {
    uint8_t f[PROP_OFFSET + 4];
    char name[64];
    while (most > 0) {
        if (now < 0) {
            for (int k = 0; k < NCLASSES && now < 0; k++) if (state[k] == ASKED) now = k;
            if (now < 0) return 0;
            memset(seen, 0, sizeof seen), walked = 0, most--;
            if (!mem_u32(where[now] + CLASS_FIELDS, &cursor)) { now = -1; return 1; } /* asks again next time */
        }
        size_t left = 0;
        for (size_t i = 0; i < NFIELDS; i++) left += field[i].cls == now && !seen[i];
        for (; cursor && left && most > 0 && walked < 6000; walked++, most--) {
            int whole = mem_read(cursor, f, sizeof f); /* a constant is shorter than a field */
            if (!whole && !mem_read(cursor, f, FIELD_NEXT + 4)) { now = -1; return 1; }
            for (size_t i = 0; whole && i < NFIELDS; i++)
                if (field[i].cls == now && !seen[i] && field[i].at == g32(f + PROP_OFFSET) && name_of(g32(f + OBJ_NAME), name) && ue_same(name, field[i].name)) seen[i] = 1, left--;
            cursor = g32(f + FIELD_NEXT);
        }
        if (cursor && left && walked < 6000) return 1;
        state[now] = GOOD;
        for (size_t i = 0; i < NFIELDS; i++)
            if (field[i].cls == now && !seen[i]) state[now] = BAD, plat_log("layout: %s.%s is not at %x", class_name[now], field[i].name, field[i].at);
        if (state[now] == GOOD) plat_log("layout: %s is as expected, after %u fields", class_name[now], walked);
        now = -1;
    }
    return 1;
}

int ue_text(const uint8_t *head, char *out, uint32_t size) {
    uint8_t w[2 * TEXT_MOST];
    uint32_t at = g32(head), n = g32(head + 4), room = g32(head + 8), k = 0;
    out[0] = 0;
    if (n <= 1 && !(n && !at)) return 1; /* empty */
    if (at < 0x10000 || n > room || n > 20000) return 0;
    if (n > sizeof w / 2) n = sizeof w / 2;
    if (!mem_read(at, w, 2 * n)) return 0;
    for (uint32_t i = 0; i < n; i++) {
        uint32_t c = g16(w + 2 * i);
        if (!c) break;
        if (c >= 0xD800 && c < 0xDC00 && i + 1 < n && (g16(w + 2 * i + 2) & 0xFC00) == 0xDC00) c = 0x10000 + ((c & 0x3FF) << 10) + (g16(w + 2 * ++i) & 0x3FF);
        else if (c >= 0xD800 && c < 0xE000) c = 0xFFFD;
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
