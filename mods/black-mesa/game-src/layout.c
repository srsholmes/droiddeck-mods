/* How it is found:
 * - The client keeps a table with the name, kind and place of every field it predicts, and hands the same names and places to
 *   the code that receives them from the server. Both must agree.
 * - The compiler leaves the names of classes in the program, tied to their tables of functions.
 * - Four short pieces of code are recognised by their shape: turning a handle into a thing, and in the engine the answers to
 *   "in a level?", "which player?", "which level?" and "is the server this program?". */
#include "layout.h"
#include "helper.h"
#include <string.h>

/* ------------------------------------------------------------------ the program */
static const char *open_program(Program *p, const uint8_t *f, size_t n) {
    memset(p, 0, sizeof *p);
    p->f = f, p->n = n;
    if (n < 0x200 || f[0] != 'M' || f[1] != 'Z') return "not a Windows program";
    uint32_t h = g32(f + 0x3C);
    if (h > n - 0x100 || g32(f + h) != 0x4550) return "not a Windows program";
    if (g16(f + h + 4) != 0x14C) return "not the 32-bit one";
    uint32_t count = g16(f + h + 6), s = h + 24 + g16(f + h + 20);
    p->stamp = g32(f + h + 8), p->base = g32(f + h + 52), p->size = g32(f + h + 80);
    if (!count || count > 16 || s > n || n - s < 40 * count) return "not laid out as expected";
    for (uint32_t i = 0; i < count; i++, s += 40) {
        Part *q = &p->part[p->parts++];
        *q = (Part){ g32(f + s + 12), g32(f + s + 8), g32(f + s + 20), g32(f + s + 16), 0, 0 };
        q->code = g32(f + s + 36) >> 29 & 1, q->writes = g32(f + s + 36) >> 31;
        if (q->disk > n || q->disk_n > n - q->disk) return "cut off";
        if (q->disk_n > q->n) q->disk_n = q->n;
        if (q->at > p->size || q->n > p->size - q->at) return "not laid out as expected";
    }
    return NULL;
}
/* `n` bytes at an address as the program writes it (counted from its preferred base); NULL if they are not on disk. */
static const uint8_t *at(const Program *p, uint32_t va, uint32_t n) {
    uint32_t a = va - p->base;
    for (int i = 0; i < p->parts; i++) {
        const Part *q = &p->part[i];
        if (a >= q->at && a - q->at <= q->disk_n && n <= q->disk_n - (a - q->at)) return p->f + q->disk + (a - q->at);
    }
    return NULL;
}
/* Whether an address is in a part that holds code, or in one that changes. */
static int in_code(const Program *p, uint32_t va) {
    for (int i = 0; i < p->parts; i++) if (p->part[i].code && va - p->base - p->part[i].at < p->part[i].n) return 1;
    return 0;
}
static int in_data(const Program *p, uint32_t va) {
    for (int i = 0; i < p->parts; i++) if (p->part[i].writes && va - p->base - p->part[i].at < p->part[i].n) return 1;
    return 0;
}

/* The address of a text that stands alone, ended by a 0 on both sides. 0 when there is none, or more than one. */
static uint32_t text(const Program *p, const char *s) {
    uint32_t found = 0, k = (uint32_t)strlen(s) + 1;
    for (int i = 0; i < p->parts; i++) {
        const Part *q = &p->part[i];
        if (q->code || q->disk_n <= k) continue;
        const uint8_t *from = p->f + q->disk, *end = from + q->disk_n - k;
        for (const uint8_t *c = from + 1; c <= end && (c = memchr(c, s[0], (size_t)(end - c) + 1)); c++) {
            if (c[-1] || memcmp(c, s, k)) continue;
            if (found) return 0;
            found = p->base + q->at + (uint32_t)(c - from);
        }
    }
    return found;
}
/* The next place on a multiple of four that holds `value`, outside of code. *from: 0 to begin with. */
static uint32_t holder(const Program *p, uint32_t value, uint32_t *from) {
    for (int i = 0; i < p->parts; i++) {
        const Part *q = &p->part[i];
        if (q->code) continue;
        for (uint32_t k = 0; k + 4 <= q->disk_n; k += 4) {
            uint32_t va = p->base + q->at + k;
            if (va > *from && g32(p->f + q->disk + k) == value) return *from = va;
        }
    }
    return 0;
}
/* The table of functions of a class, by the name the compiler gave it. */
static uint32_t functions(const Program *p, const char *name) {
    uint32_t t = text(p, name), found = 0;
    if (!t) return 0;
    for (uint32_t r = 0; holder(p, t - 8, &r);) {
        const uint8_t *b = at(p, r - 12, 8);
        if (!b || g32(b) || g32(b + 4)) continue; /* the table of a part of the class */
        for (uint32_t v = 0; holder(p, r - 12, &v);) {
            const uint8_t *first = at(p, v + 4, 4);
            if (!first || !in_code(p, g32(first))) continue;
            if (found && found != v + 4) return 0;
            found = v + 4;
        }
    }
    return found;
}
/* Whether the bytes are the shape, written as "8B 0D ???? C3". Every "????" is a number of four bytes, given in `out`; "?" is any byte. */
static int shape(const uint8_t *b, const char *s, uint32_t *out) {
    for (; *s; s++) {
        if (*s == ' ') continue;
        if (*s == '?') {
            if (!strncmp(s, "????", 4)) *out++ = g32(b), b += 4, s += 3;
            else b++;
            continue;
        }
        int hi = s[0] <= '9' ? s[0] - '0' : s[0] - 'A' + 10, lo = s[1] <= '9' ? s[1] - '0' : s[1] - 'A' + 10;
        if (*b++ != hi * 16 + lo) return 0;
        s++;
    }
    return 1;
}

/* ------------------------------------------------------------------ the client */
#define KIND_FIELD 52u      /* the size of an entry: kind, name, place, 0, count and flags, ..., table of an object inside */
enum { WHOLE = 5, YES_NO = 6, INSIDE = 10, A_THING = 13 };
typedef struct { const char *name; uint32_t kind, count; uint32_t text, place, entry; int entries, sent; } Field;

const char *find_client(const uint8_t *file, size_t n, Client *c) {
    enum { HEALTH, AMMO, ACTIVE, LOCAL, SUIT, PRIMARY, SECONDARY, CLIP, FIELDS };
    Field f[FIELDS] = {
        [HEALTH] = { .name = "m_iHealth", .kind = WHOLE, .count = 1 },
        [AMMO] = { .name = "m_iAmmo", .kind = WHOLE, .count = AMMO_KINDS },
        [ACTIVE] = { .name = "m_hActiveWeapon", .kind = A_THING, .count = 1 },
        [LOCAL] = { .name = "m_Local", .kind = INSIDE, .count = 1 },
        [SUIT] = { .name = "m_bWearingSuit", .kind = YES_NO, .count = 1 },
        [PRIMARY] = { .name = "m_iPrimaryAmmoType", .kind = WHOLE, .count = 1 },
        [SECONDARY] = { .name = "m_iSecondaryAmmoType", .kind = WHOLE, .count = 1 },
        [CLIP] = { .name = "m_iClip1", .kind = WHOLE, .count = 1 },
    };
    static Program p;
    memset(c, 0, sizeof *c);
    const char *why = open_program(&p, file, n);
    if (why) return why;
    c->stamp = p.stamp, c->size = p.size;

    /* the client's own table of fields */
    for (int i = 0; i < FIELDS; i++) {
        if (!(f[i].text = text(&p, f[i].name))) return "a field of the player is not named";
        for (uint32_t r = 0; holder(&p, f[i].text, &r);) {
            const uint8_t *e = at(&p, r - 4, KIND_FIELD);
            if (!e || g32(e) != f[i].kind || g16(e + 16) != f[i].count || g32(e + 12)) continue; /* the same name of something else */
            f[i].place = g32(e + 8), f[i].entry = r - 4, f[i].entries++;
        }
        if (f[i].entries != 1) return "a field of the player is not in its table once";
        if (f[i].place > 0x8000 || (f[i].kind != YES_NO && f[i].place % 4)) return "a field of the player has a strange place";
    }
    /* the suit is told inside of m_Local, whose table is filled in when the client starts: its first entry, and how many */
    uint32_t inside = g32(at(&p, f[LOCAL].entry, KIND_FIELD) + 32), first = 0, entries = 0;

    /* what the client receives from the server: push place, push name */
    uint32_t armour = text(&p, "m_ArmorValue");
    for (int i = 0; i < p.parts; i++) {
        const uint8_t *b = p.f + p.part[i].disk;
        if (!p.part[i].code) continue;
        for (uint32_t k = 5; k + 10 <= p.part[i].disk_n; k++) {
            if (b[k] == 0xC7 && b[k + 1] == 0x05) {
                if (g32(b + k + 2) == inside) first = g32(b + k + 6);
                if (g32(b + k + 2) == inside + 4) entries = g32(b + k + 6);
            }
            if (b[k] != 0x68 || b[k - 5] != 0x68) continue;
            uint32_t name = g32(b + k + 1), place = g32(b + k - 4);
            for (int j = 0; j < FIELDS; j++) if (name == f[j].text && place == f[j].place) f[j].sent = 1;
            /* named by the player every Source game has and again by this game's own, which is the one in use: what a
             * class adds lies behind what it is made from */
            if (armour && name == armour && place < 0x8000 && !(place % 4) && place > c->armour) c->armour = place;
        }
    }
    for (int i = 0; i < FIELDS; i++) if (!f[i].sent) return "the two lists of the player's fields do not agree";
    if (entries > 200 || f[SUIT].entry - first >= entries * KIND_FIELD) return "the suit is not where it was";
    if (c->armour <= f[HEALTH].place) c->armour = 0;

    if (!(c->player = functions(&p, ".?AVC_BlackMesaPlayer@@"))) return "the player's class is not named";

    /* a handle's way to its thing, in the code that asks for the weapon in hand */
    for (int i = 0; i < p.parts; i++) {
        const uint8_t *b = p.f + p.part[i].disk;
        if (!p.part[i].code) continue;
        for (uint32_t k = 0; k + 48 <= p.part[i].disk_n; k++) {
            uint32_t v[3];
            if (b[k] != 0x8B || b[k + 1] != 0x91 || g32(b + k + 2) != f[ACTIVE].place) continue;
            if (!shape(b + k, "8B 91 ???? 83 FA FF 74 ? A1 ???? 8B CA 81 E1 ???? C1 EA", v)) continue;
            uint32_t shift = b[k + 26];
            if (!shape(b + k + 27, "03 C9 39 54 C8 08 75 ? 8B 44 C8 04 C3", NULL)) continue;
            if (shift < 8 || shift > 16 || v[2] != (1u << shift) - 1 || !in_data(&p, v[1])) return "handles work differently";
            if (c->list && c->list != v[1] - p.base) return "handles work differently";
            c->list = v[1] - p.base, c->mask = v[2], c->shift = shift;
        }
    }
    if (!c->list) return "the list of things was not found";
    c->player -= p.base;
    c->health = f[HEALTH].place, c->ammo = f[AMMO].place, c->active = f[ACTIVE].place, c->suit = f[LOCAL].place + f[SUIT].place;
    c->primary = f[PRIMARY].place, c->secondary = f[SECONDARY].place, c->clip = f[CLIP].place;
    return NULL;
}

/* ------------------------------------------------------------------ the engine */
#define ANSWERS 100u
const char *find_engine(const uint8_t *file, size_t n, Engine *e) {
    static Program p;
    uint32_t v[4], slots = 0;
    memset(e, 0, sizeof *e);
    const char *why = open_program(&p, file, n);
    if (why) return why;
    e->stamp = p.stamp, e->size = p.size;

    if (!text(&p, "-insecure")) return "the engine does not know -insecure"; /* see insecure.h: without it nothing may be read */

    /* what the engine answers the client */
    uint32_t table = functions(&p, ".?AVCEngineClient@@");
    if (!table) return "the engine's answers are not named";
    for (int turn = 0; turn < 2; turn++)
        for (uint32_t i = 0; i < ANSWERS; i++) {
            const uint8_t *q = at(&p, table + 4 * i, 4), *b = q && in_code(&p, g32(q)) ? at(&p, g32(q), 48) : NULL;
            if (!b) break; /* the end of the table */
            if (!turn) {
                if (shape(b, "33 C0 83 3D ???? 06 0F 94 C0 C3", v)) {
                    if (e->state && e->state != v[0]) return "the engine's state is not clear";
                    e->state = v[0];
                }
                if (shape(b, "A1 ???? 40 C3", v)) e->slot = v[0], slots++;
            } else if (shape(b, "80 3D ???? 00 74 ? B8 ???? C3 83 3D ???? 02 B8 ???? B9", v) && v[2] == e->state)
                e->level = g32(b + 28); /* the long name, then the short one, which is the last */
        }
    if (!e->state || slots != 1 || !e->level) return "the engine's answers look different";

    /* the title of its console says "Map '...'" only when the server is this program */
    uint32_t title = text(&p, "Map '%s'"), long_level = 0;
    for (int i = 0; title && i < p.parts; i++) {
        const uint8_t *b = p.f + p.part[i].disk;
        if (!p.part[i].code) continue;
        for (uint32_t k = 40; k + 5 <= p.part[i].disk_n; k++)
            if (b[k] == 0x68 && g32(b + k + 1) == title && shape(b + k - 22, "8B 0D ???? 8B 01 8B 40 18 FF D0 68 ???? 84 C0 74 ?", v)) e->channel = v[0], long_level = v[1];
    }
    if (!e->channel || long_level != e->level) return "the engine's connection was not found";
    if (!(e->channel_kind = functions(&p, ".?AVCNetChan@@"))) return "the engine's connection is not named";
    const uint8_t *q = at(&p, e->channel_kind + 0x18, 4), *b = q ? at(&p, g32(q), 11) : NULL;
    if (!b || !shape(b, "81 C1 ???? E9 ????", v) || v[0] > 0x4000 || v[0] < 4) return "the engine's connection looks different";
    const uint8_t *local = at(&p, g32(q) + 11 + v[1], 9);
    if (!local || !shape(local, "33 C0 83 39 01 0F 94 C0 C3", NULL)) return "the engine's connection looks different";
    e->remote = v[0];

    uint32_t *all[] = { &e->state, &e->slot, &e->level, &e->channel };
    for (size_t i = 0; i < sizeof all / sizeof *all; i++) {
        if (!in_data(&p, *all[i])) return "the engine's numbers are in a strange place";
        *all[i] -= p.base;
    }
    e->channel_kind -= p.base;
    return NULL;
}
