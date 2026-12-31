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
static uint32_t known[160], known_mask[160]; /* class pointers met so far, and which of ours each comes from */
static int nknown;
static int now = -1;                         /* the class being checked */
static uint32_t cursor, walked;

void ue_setup(uint32_t module) {
    base = module, nknown = 0, now = -1;
    memset(state, 0, sizeof state), memset(where, 0, sizeof where);
}

void odd(const char *what, uint32_t value) {
    static struct { const char *what; int times; } said[40]; /* each has its own few lines, so that one can't use up all */
    size_t i = 0;
    while (i < 39 && said[i].what && strcmp(said[i].what, what)) i++;
    said[i].what = what;
    if (said[i].times++ < 4) plat_log("left out: %s, %d (%08x)", what, (int)value, value);
}

static int name_of(uint32_t index, char out[64]) {
    uint8_t h[8];
    uint32_t entry;
    char raw[64];
    if (!mem_read(base + NAMES_AT, h, 8) || index >= g32(h + 4) || !mem_u32(g32(h) + 4 * index, &entry) || !mem_read(entry + 0x10, raw, sizeof raw)) return 0;
    raw[63] = 0;
    for (char *c = raw; *c; c++) if (*c < 0x20 || *c > 0x7E) return 0;
    memcpy(out, raw, 64);
    return raw[0] != 0;
}
int ue_name(const uint8_t *head, char out[64]) {
    if (!name_of(g32(head), out)) return 0;
    size_t n = strlen(out);
    if (g32(head + 4)) snprintf(out + n, 64 - n, "_%u", g32(head + 4) - 1);
    return 1;
}
int ue_class_name(uint32_t c, char out[64]) {
    uint32_t index;
    return mem_u32(c + OBJ_NAME, &index) && name_of(index, out);
}

/* which of our classes this one comes from, a bit for each; 0 also when it can't be read */
static uint32_t mask_of(uint32_t c) {
    uint32_t mask = 0, up = c;
    char name[64];
    for (int i = 0; i < nknown; i++) if (known[i] == c) return known_mask[i];
    for (int depth = 0; up && depth < 24; depth++) {
        if (!ue_class_name(up, name)) return 0;
        for (int k = 0; k < NCLASSES; k++) if (!strcmp(name, class_name[k])) mask |= 1u << k, where[k] = up;
        if (!mem_u32(up + CLASS_SUPER, &up)) return 0;
    }
    if (nknown == (int)(sizeof known / sizeof *known)) nknown = 0;
    known[nknown] = c, known_mask[nknown++] = mask;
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
void ue_forget(void) { nknown = 0; }
int ue_bad(int cls) { return state[cls] == BAD; }

int ue_check(int most) {
    uint8_t f[0x60];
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
                if (field[i].cls == now && !seen[i] && field[i].at == g32(f + PROP_OFFSET) && name_of(g32(f + OBJ_NAME), name) && !strcmp(name, field[i].name)) seen[i] = 1, left--;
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
    uint8_t w[2 * 640];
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
