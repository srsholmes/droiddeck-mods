/* Reads BioShock Remastered from outside and tells the page what it read. It only ever reads. Every round starts from the
 * game's engine, so nothing is followed that a loading screen may have thrown away. fields.h says what is read, ue.c finds
 * it in the game's own list of fields. */
#include "fields.h"
#include "ue.h"
#include <stdio.h>
#include <string.h>

#define EXPORTER "0.1.0"
#ifndef SETTLE_MS
#define SETTLE_MS 10000u  /* the game's start is left alone */
#endif
#ifndef TICK_MS
#define TICK_MS 500u      /* each time the health and what is in the bag, and one of the four other parts */
#endif
#ifndef GONE_MS
#define GONE_MS 30000u    /* nobody played for this long: the menu, or a very long loading screen */
#endif
#ifndef RETRY_MS
#define RETRY_MS 10000u   /* a part that failed is tried again after this long */
#endif
#ifndef PATIENCE_MS
#define PATIENCE_MS 15000u /* a part has failed when it did so for this long: a new level is not complete at once */
#endif
#ifndef BLINK_MS
#define BLINK_MS 1500u    /* nobody played for less than this is no loading screen */
#endif

enum { HELLO, STEPS, STATUS, VITALS, PLACE_T, WEAPONS_T, GENES_T, DIARIES_T, NTOPICS };
enum { ATTACHED, BUILD, PLAYER_S, PLACE_S, WEAPONS_S, GENES_S, DIARIES_S };

const Helper *helper(void) {
    static const char *const watch[] = { EXE_NAME, NULL };
    static const char *const topics[] = { "hello", "steps", "status", "vitals", "place", "weapons", "genes", "diaries", NULL };
    static const char *const names[] = { "attached", "build", "player", "place", "weapons", "genes", "diaries", NULL };
    static const Helper h = {
        .title = "BioShock Remastered", .version = EXPORTER, .starter = EXE_NAME, .game = EXE_NAME, .watch = watch,
        .linger_ms = 5000,
        .log = "BIOSDS.log", .port = 27497,
        .topics = topics, .steps = names, .steps_topic = STEPS, .calls = 200, .bytes = 500000, .top = TOP_32,
    };
    return &h;
}

static uint32_t base, pawn;
static uint8_t me[0x1400];                   /* the player, copied once a round */
static char map_name[64];                    /* the file the level came from */
static const char *stage;

static void status(const char *now) {
    if (stage != now) plat_log("status: %s", now);
    stage = now;
    Buf b = begin();
    put(&b, "\"stage\":\"%s\"", now);
    set(STATUS, &b);
}

#define NEED(call) do { int r_ = (call); if (r_ != SHOW) return r_; } while (0)

static void field_text(Buf *b, const char *key, const char *s) {
    if (s[0]) put(b, ",\"%s\":", key), put_text(b, s);
}
static int put_name(Buf *b, const char *key, const uint8_t *head) {
    char s[64];
    if (!ue_name(head, s)) return 0;
    field_text(b, key, s);
    return 1;
}

/* ------------------------------------------------------------------ the bag */
static struct { uint32_t cls, n; } bag[SLOTS_MOST];
static struct { uint32_t cls; uint8_t what; } met_kinds[64]; /* kinds of things met: 1 a first aid kit, 2 an EVE hypo */
static int nmet_kinds;
static int nbag, bag_look;                   /* -1: not known; what the last look at it gave */
static uint32_t in_bag(uint32_t cls) {
    uint32_t n = 0;
    for (int i = 0; i < nbag; i++) if (bag[i].cls == cls) n += bag[i].n;
    return n;
}
static int what_is(uint32_t cls) {
    char s[64];
    for (int i = 0; i < nmet_kinds; i++) if (met_kinds[i].cls == cls) return met_kinds[i].what;
    if (!ue_name_of(cls, s)) return 0;
    if (nmet_kinds == (int)(sizeof met_kinds / sizeof *met_kinds)) nmet_kinds = 0;
    met_kinds[nmet_kinds].cls = cls;
    return met_kinds[nmet_kinds++].what = !strcmp(s, "MedHypo") ? 1 : !strcmp(s, "BioAmmoHypo") ? 2 : 0;
}
static int read_bag(void) {
    static struct { uint32_t cls, n; } now[SLOTS_MOST]; /* all of it or nothing: things move up when one is used */
    uint8_t o[0x300], s[0x80];
    int found = 0;
    NEED(ue_object(BAGMAN, U32(me, BAGS), o, sizeof o));
    NEED(ue_object(BAGCLASS, U32(o, BAG), o, sizeof o));
    for (int i = 0; i < SLOTS_MOST; i++) {
        uint32_t p = g32(AT(o, SLOTS) + 4 * i);
        if (!p) continue;
        NEED(ue_object(STACK, p, s, sizeof s));
        uint32_t cls = U32(s, STACK_OF), n = U32(s, STACK_COUNT);
        if (!cls) continue;
        if (n > 100000) { odd("how many of a thing", n); continue; }
        now[found].cls = cls, now[found++].n = n;
    }
    memcpy(bag, now, sizeof now), nbag = found;
    return SHOW;
}

static void put_float(Buf *b, int *some, const char *key, float v, float most) {
    if (!(v >= 0 && v <= most)) { odd(key, (uint32_t)(int32_t)(v == v && v > -1e9f && v < 1e9f ? v : -1)); return; }
    int n = (int)v;
    put(b, "%s\"%s\":%d", (*some)++ ? "," : "", key, n + (v > (float)n));
}
static void put_count(Buf *b, int *some, const char *key, uint32_t n) {
    if (n > 1000000) odd(key, n);
    else put(b, "%s\"%s\":%u", (*some)++ ? "," : "", key, n);
}
static void vitals(void) {
    static int fails;
    int some = 0;
    bag_look = read_bag();
    if (bag_look == SHOW) fails = 0;
    else if (bag_look == FAILED && ++fails >= 3) nbag = -1; /* for a moment what was there stays */
    Buf b = begin();
    put_float(&b, &some, "health", ue_float(AT(me, HEALTH)), 100000), put_float(&b, &some, "maxHealth", ue_float(AT(me, HEALTH_MAX)), 100000);
    put_float(&b, &some, "eve", ue_float(AT(me, EVE)), 100000), put_float(&b, &some, "maxEve", ue_float(AT(me, EVE_MAX)), 100000);
    put_count(&b, &some, "dollars", U32(me, DOLLARS)), put_count(&b, &some, "adam", U32(me, ADAM));
    if (nbag >= 0) {
        uint32_t kits = 0, hypos = 0;
        for (int i = 0; i < nbag; i++) {
            int what = what_is(bag[i].cls);
            if (what == 1) kits += bag[i].n;
            if (what == 2) hypos += bag[i].n;
        }
        put_count(&b, &some, "kits", kits), put_count(&b, &some, "hypos", hypos);
    }
    set(VITALS, &b);
}

/* ------------------------------------------------------------------ where the player is, and what to do */
#define GOALS_MOST 24
#define TOP_MOST 256         /* the game makes all of them at its start, about 90, and hides what is to come */
typedef struct { Buf *b; uint32_t active; int all, told, lost, nseen; uint32_t seen[96]; } Goals;

/* Goals name the levels they belong to, by the names of their files. 1 this one, 0 others, -1 it names none. */
static int for_here(const uint8_t *q) {
    uint8_t names[8 * 24];
    uint32_t at;
    char s[64];
    int n = ue_list(AT(q, QUEST_LEVELS), 24, &at), any = 0;
    if (n < 0 || (n && !mem_read(at, names, 8u * (uint32_t)n))) return -1;
    for (int i = 0; i < n; i++) {
        if (!ue_name(names + 8 * i, s) || !s[0]) continue;
        any = 1;
        if (ue_same(s, map_name)) return 1;
    }
    return any ? 0 : -1;
}
static int hint(Buf *b, const uint8_t *q) {
    uint8_t rows[24 * 0x14];
    char s[800];
    uint32_t at;
    const uint8_t *now = AT(q, QUEST_HINT);
    int n = ue_list(AT(q, QUEST_HINTS), 24, &at);
    if (!ue_name(now, s)) return FAILED;
    int first = !s[0]; /* until the story names one the game shows the first */
    if (n < 0 || (n && !mem_read(at, rows, 0x14u * (uint32_t)n))) return FAILED;
    for (int i = 0; i < n; i++)
        if (first || !memcmp(rows + 0x14 * i, now, 8)) {
            if (!ue_text(rows + 0x14 * i + HINT_TEXT, s, sizeof s)) return FAILED;
            field_text(b, "hint", s);
            break;
        }
    return SHOW;
}
/* above: whether the goal it is a part of is for here, and was told */
static int goal(Goals *g, uint32_t p, int depth, int above_here, int above_told) {
    uint8_t q[0x200], parts[4 * GOALS_MOST];
    char s[900];
    uint32_t at;
    if (!p || depth > 3) return SHOW;
    for (int i = 0; i < g->nseen; i++) if (g->seen[i] == p) return SHOW;
    if (g->nseen == (int)(sizeof g->seen / sizeof *g->seen)) return SHOW;
    g->seen[g->nseen++] = p;
    NEED(ue_object(QUEST, p, q, sizeof q));
    if (BIT(q, QUEST_HIDDEN) || BIT(q, QUEST_OVER)) return SHOW;
    if (!ue_text(AT(q, QUEST_NAME), s, sizeof s)) return FAILED;
    int here = g->all ? 1 : for_here(q), told = 0;
    if (here < 0) here = above_here; /* a part that names no level goes where its goal goes */
    if (!here) g->lost++;
    if (here && s[0] && g->told < GOALS_MOST) {
        uint32_t of = U32(q, QUEST_OF), done = U32(q, QUEST_DONE);
        put(g->b, "%s{\"name\":", g->told++ ? "," : ""), put_text(g->b, s);
        if (!ue_text(AT(q, QUEST_TEXT), s, sizeof s)) return FAILED;
        field_text(g->b, "text", s);
        if (of > 1 && of < 1000 && done <= of) put(g->b, ",\"done\":%u,\"of\":%u", done, of);
        put(g->b, ",\"part\":%s,\"active\":%s", above_told ? "true" : "false", p == g->active ? "true" : "false");
        put_name(g->b, "room", AT(q, QUEST_ROOM));
        NEED(hint(g->b, q));
        put(g->b, "}");
        told = 1;
    }
    int n = ue_list(AT(q, QUEST_PARTS), GOALS_MOST, &at);
    if (n < 0 || (n && !mem_read(at, parts, 4u * (uint32_t)n))) return FAILED;
    for (int i = 0; i < n; i++) NEED(goal(g, g32(parts + 4 * i), depth + 1, here, told));
    return SHOW;
}
static int goals(Buf *b, Goals *g) {
    uint8_t o[0x100], top[4 * TOP_MOST], q[0x200], shown[TOP_MOST];
    uint32_t at;
    NEED(ue_object(QUESTS, U32(me, GOALS), o, sizeof o));
    int n = ue_list(AT(o, QUESTS_TOP), TOP_MOST, &at);
    if (n < 0 || (n && !mem_read(at, top, 4u * (uint32_t)n))) return FAILED;
    for (int i = 0; i < n; i++) { /* once each, as the rest may go through them twice */
        if ((shown[i] = g32(top + 4 * i) != 0)) NEED(ue_object(QUEST, g32(top + 4 * i), q, sizeof q));
        if (shown[i]) shown[i] = !BIT(q, QUEST_HIDDEN) && !BIT(q, QUEST_OVER);
    }
    size_t start = b->n;
    g->b = b, g->active = U32(o, QUESTS_ACTIVE);
    /* those of this level; should there be none at all, those of the others, so that a wrong guess hides nothing */
    for (g->all = 0; g->all < 2; g->all++) {
        b->n = start, g->told = g->lost = g->nseen = 0;
        for (int i = 0; i < n; i++) if (shown[i]) NEED(goal(g, g32(top + 4 * i), 0, 1, 0));
        if (g->told || !g->lost) break;
    }
    return SHOW;
}

#define ROOMS_MOST 128
static int place(void) {
    static uint8_t o[0x1000], rows[ROOMS_MOST * 0x18];
    static Buf b;                /* begin() has one buffer, and nothing else is begun while this is filled */
    uint8_t zone[0x700], areas[40 * 0x14];
    char s[200];
    uint32_t at, level = U32(me, LEVEL), in = g32(AT(me, REGION)); /* the zone is the first of the region's values */
    int nrooms, nareas, some = 0, unseen = 0, here = -1;
    NEED(ue_object(LEVELINFO, level, o, sizeof o));
    nrooms = ue_list(AT(o, ROOMS), ROOMS_MOST, &at);
    if (nrooms < 0 || (nrooms && !mem_read(at, rows, 0x18u * (uint32_t)nrooms))) return FAILED;
    nareas = ue_list(AT(o, AREAS), 40, &at);
    if (nareas < 0 || (nareas && !mem_read(at, areas, 0x14u * (uint32_t)nareas))) return FAILED;
    uint8_t room[8] = { 0 };
    if (in) {
        int r = ue_object(ZONE, in, zone, sizeof zone);
        if (r == WAIT) return WAIT;
        if (r == SHOW) memcpy(room, AT(zone, ZONE_ROOM), 8);
    }
    b = begin();
    put(&b, "\"seen\":[");
    for (int i = 0; i < nrooms; i++) {
        const uint8_t *row = rows + 0x18 * i;
        if (!ue_name(row, s)) return FAILED;
        if (!s[0]) continue;
        int now = !memcmp(row, room, 8);
        if (now) here = i;
        if (!now && !(ue_float(row + ROOM_TIME) > 0)) { unseen++; continue; }
        put(&b, "%s", some++ ? "," : ""), put_text(&b, s);
    }
    put(&b, "],\"unseen\":%d,\"goals\":[", unseen);
    Goals g = { 0 };
    NEED(goals(&b, &g));
    put(&b, "]");
    if (!ue_text(AT(o, LEVEL_NAME), s, sizeof s) || (!s[0] && !ue_text(AT(o, LEVEL_TITLE), s, sizeof s))) return FAILED;
    field_text(&b, "title", s), field_text(&b, "map", map_name);
    if (here >= 0) {
        put_name(&b, "room", room);
        for (int i = 0; i < nareas; i++)
            if (!memcmp(areas + 0x14 * i, rows + 0x18 * here + ROOM_AREA, 8)) {
                if (!ue_text(areas + 0x14 * i + AREA_TEXT, s, sizeof s)) return FAILED;
                field_text(&b, "area", s);
                break;
            }
    }
    static uint32_t told = ~0u;
    uint32_t sum = (uint32_t)(nrooms * 1000 + here * 100 + g.told);
    if (told != sum) told = sum, plat_log("place: %s, %d rooms, %d seen, in number %d, %d goals", map_name, nrooms, some, here, g.told);
    set(PLACE_T, &b);
    return SHOW;
}

/* ------------------------------------------------------------------ things with a name: they never change */
typedef struct { uint32_t obj, id; uint8_t track; uint32_t before; char name[96], text[1200]; } Thing;
static Thing things[260];
static int nthings;
/* By the class of a thing; cls: ITEM or GENE. NULL with *r saying why. A few new ones a round. */
static const Thing *thing_of(int cls, uint32_t obj, int *fresh, int *r) {
    uint8_t o[0x140];
    uint32_t id;
    if (!obj || !mem_u32(obj + OBJ_NAME, &id)) return *r = FAILED, NULL;
    for (int i = 0; i < nthings; i++) if (things[i].obj == obj && things[i].id == id) return &things[i];
    if (++*fresh > 16) return *r = WAIT, NULL;
    if (nthings == (int)(sizeof things / sizeof *things)) return nthings = 0, *r = WAIT, NULL; /* the look starts again */
    Thing *t = &things[nthings];
    memset(t, 0, sizeof *t);
    if ((*r = ue_defaults(ITEM, obj, o, sizeof o)) != SHOW) return NULL;
    *r = FAILED;
    if (!ue_text(AT(o, ITEM_NAME), t->name, sizeof t->name) || !ue_text(AT(o, ITEM_TEXT), t->text, sizeof t->text)) return NULL;
    if (cls == GENE) {
        if ((*r = ue_defaults(GENE, obj, o, sizeof o)) != SHOW) return NULL;
        t->track = AT(o, GENE_TRACK)[0], t->before = U32(o, GENE_BEFORE);
        if (!t->text[0] && !ue_text(AT(o, GENE_EFFECT), t->text, sizeof t->text)) return *r = FAILED, NULL;
    }
    t->obj = obj, t->id = id, nthings++;
    *r = SHOW;
    return t;
}

static int weapons(void) {
    uint8_t held[4 * 32], w[0x800], kinds[4 * 12];
    static Buf b;
    char id[64], s[120];
    uint32_t at, cls;
    int some = 0, fresh = 0, wait = 0, r;
    if (nbag < 0) return bag_look; /* without the bag nothing could be counted */
    int n = ue_list(AT(me, HOLDABLES), 32, &at);
    if (n < 0 || (n && !mem_read(at, held, 4u * (uint32_t)n))) return FAILED;
    b = begin();
    put(&b, "\"list\":[");
    for (int i = 0; i < n; i++) {
        uint32_t p = g32(held + 4 * i);
        if (!p) continue;
        if (!mem_u32(p + OBJ_CLASS, &cls)) return FAILED;
        if (!ue_from(WEAPON, cls)) { if (!ue_readable(cls)) return FAILED; continue; } /* plasmids are held too */
        NEED(ue_object(WEAPON, p, w, sizeof w));
        if (!ue_name_of(cls, id) || !ue_text(AT(w, WEAPON_NAME), s, sizeof s)) return FAILED;
        put(&b, "%s{\"id\":", some++ ? "," : ""), put_text(&b, id), put(&b, ",\"name\":"), put_text(&b, s[0] ? s : id);
        put(&b, ",\"held\":%s", p == U32(me, HELD) ? "true" : "false");
        uint32_t rounds = U32(w, WEAPON_ROUNDS), in = U32(w, WEAPON_IN);
        int uses = BIT(w, WEAPON_USES), nkinds = uses ? ue_list(AT(w, WEAPON_AMMO), 12, &at) : 0;
        if (uses && rounds < 10000) put(&b, ",\"loaded\":%u", rounds);
        if (nkinds < 0 || (nkinds && !mem_read(at, kinds, 4u * (uint32_t)nkinds))) return FAILED;
        put(&b, ",\"ammo\":[");
        for (int k = 0, told = 0; k < nkinds; k++) {
            uint32_t c = g32(kinds + 4 * k);
            const Thing *t = c ? thing_of(ITEM, c, &fresh, &r) : NULL;
            if (!c) continue;
            if (!t) { if (r == WAIT) { wait = 1; continue; } return FAILED; }
            if (!ue_name_of(c, id)) return FAILED;
            put(&b, "%s{\"id\":", told++ ? "," : ""), put_text(&b, id), put(&b, ",\"name\":"), put_text(&b, t->name[0] ? t->name : id);
            put(&b, ",\"n\":%u,\"in\":%s}", in_bag(c), c == in ? "true" : "false");
        }
        put(&b, "]}");
    }
    put(&b, "]");
    if (wait) return WAIT;
    static int logged;
    if (!logged++) plat_log("weapons: %.*s", (int)(b.n < 700 ? b.n : 700), b.p);
    set(WEAPONS_T, &b);
    return SHOW;
}

/* ------------------------------------------------------------------ plasmids and tonics */
#define GENES_MOST 160
/* The class of a plasmid has its name. Those met this session; class 0: it is not loaded, and is looked for again now and then. */
static struct { uint8_t name[8]; uint32_t cls; } met_genes[GENES_MOST];
static int nmet_genes;
static unsigned gene_looks;
/* 0 with *r == SHOW: there is none by now */
static uint32_t gene_of(const uint8_t *name, int *fresh, int *r) {
    int i = 0;
    while (i < nmet_genes && memcmp(met_genes[i].name, name, 8)) i++;
    *r = SHOW;
    if (i < nmet_genes && (met_genes[i].cls || (gene_looks + (unsigned)i) % 3)) return met_genes[i].cls;
    if (++*fresh > 8) return *r = WAIT, 0; /* one takes about thirty reads */
    if (i == GENES_MOST) return nmet_genes = 0, *r = WAIT, 0;
    uint32_t cls = ue_find_class(name);
    if (cls && !ue_from(GENE, cls)) odd("a plasmid that is none", cls), cls = 0;
    memcpy(met_genes[i].name, name, 8), met_genes[i].cls = cls;
    if (i == nmet_genes) nmet_genes++;
    return cls;
}
static int put_gene(Buf *b, int *told, const uint8_t *name, const Thing *t) {
    char id[64];
    if (!ue_name(name, id)) return 0;
    put(b, "%s{\"id\":", (*told)++ ? "," : ""), put_text(b, id), put(b, ",\"name\":"), put_text(b, t && t->name[0] ? t->name : id);
    if (t) field_text(b, "text", t->text);
    put(b, "}");
    return 1;
}
static int genes(void) {
    static const char *const kind[NTRACKS] = { NULL, "plasmid", "physical", "engineering", "combat" };
    static const Thing *all[GENES_MOST];
    static Buf b;
    uint8_t man[0x100], owned[8 * GENES_MOST], t[NTRACKS][0x80], worn[GENES_MOST] = { 0 };
    uint32_t at;
    static int going_on;
    int fresh = 0, looked = 0, wait = 0, r, some = 0, strange = 0;
    NEED(ue_object(GENEMAN, U32(me, GENES), man, sizeof man));
    int n = ue_list(AT(man, OWNED), GENES_MOST, &at);
    if (n < 0 || (n && !mem_read(at, owned, 8u * (uint32_t)n))) return FAILED;
    if (!going_on) gene_looks++;
    going_on = 0;
    for (int k = 1; k < NTRACKS; k++) NEED(ue_object(TRACK, g32(AT(man, TRACKS) + 4 * k), t[k], sizeof t[k]));
    for (int i = 0; i < n; i++) {
        uint32_t cls = gene_of(owned + 8 * i, &looked, &r);
        all[i] = NULL;
        if (!cls && r == SHOW) strange++;
        if (cls) all[i] = thing_of(GENE, cls, &fresh, &r);
        if (r == FAILED) return FAILED;
        if (all[i] && all[i]->id != g32(owned + 8 * i)) all[i] = NULL, nmet_genes = 0, r = WAIT; /* another class is there now */
        wait |= r == WAIT;
    }
    if (wait) return going_on = 1, WAIT;
    b = begin();
    put(&b, "\"tracks\":[");
    for (int k = 1; k < NTRACKS; k++) {
        uint32_t slots = U32(t[k], TRACK_SLOTS);
        int told = 0;
        if (slots > TRACK_MOST) return odd("the places for plasmids", slots), FAILED;
        put(&b, "%s{\"kind\":\"%s\",\"slots\":%u,\"worn\":[", some++ ? "," : "", kind[k], slots);
        for (uint32_t i = 0; i < slots; i++) {
            const uint8_t *name = AT(t[k], TRACK_WORN) + 8 * i;
            char id[64];
            int own = 0;
            if (!ue_name(name, id)) return FAILED;
            if (!id[0]) continue;
            while (own < n && memcmp(owned + 8 * own, name, 8)) own++;
            if (own < n) worn[own] = 1;
            put_gene(&b, &told, name, own < n ? all[own] : NULL);
        }
        put(&b, "],\"spare\":["), told = 0;
        for (int i = 0; i < n; i++) {
            if (!all[i] || all[i]->track != k || worn[i]) continue;
            int better = 0; /* a stronger one of the same is owned: this one is of no use any more */
            for (int j = 0; j < n; j++) better |= all[j] && all[j]->before == all[i]->obj;
            if (!better) put_gene(&b, &told, owned + 8 * i, all[i]);
        }
        put(&b, "]}");
    }
    put(&b, "]");
    static int logged = -1;
    if (logged != n) logged = n, plat_log("genes: %d owned, %d without a class. %.*s", n, strange, (int)(b.n < 500 ? b.n : 500), b.p);
    set(GENES_T, &b);
    return SHOW;
}

/* ------------------------------------------------------------------ diaries */
#define DIARIES_MOST 420
#define DIARIES_BYTES (300u << 10)
typedef struct { uint32_t cls, id_no; char id[64], name[160], who[80], face[64], place[200], date[48], text[3000]; uint8_t radio; unsigned met; } Diary;
static Diary diaries_[DIARIES_MOST];
static unsigned load = 1;     /* a diary met during this load is still where it was */
static int ndiaries, journal_n = -1; /* how long the journal was when it was last told; -1 not yet */

static int read_diary(uint32_t cls, uint32_t id_no, Diary *d) {
    uint8_t o[0x140], lines[12 * 16];
    uint32_t at;
    char k[64];
    NEED(ue_class(ITEM, cls));
    NEED(ue_defaults(LOG, cls, o, sizeof o)); /* begins with all that any thing has */
    if (!ue_name_of(cls, d->id) || !ue_text(AT(o, ITEM_NAME), d->name, sizeof d->name)) return FAILED;
    if (!ue_text(AT(o, LOG_WHO), d->who, sizeof d->who) || !ue_text(AT(o, LOG_PLACE), d->place, sizeof d->place) || !ue_text(AT(o, LOG_DATE), d->date, sizeof d->date) ||
        !ue_name(AT(o, LOG_FACE), d->face) || !ue_name(AT(o, LOG_KIND), k)) return FAILED;
    d->radio = strcmp(k, "Log") != 0;
    int n = ue_list(AT(o, LOG_TEXT), 16, &at);
    size_t have = 0;
    if (n < 0 || (n && !mem_read(at, lines, 12u * (uint32_t)n))) return FAILED;
    d->text[0] = 0;
    for (int i = 0; i < n && have + 8 < sizeof d->text; i++) {
        if (have) strcpy(d->text + have, "\xE2\x80\xA9"), have += 3;
        if (!ue_text(lines + 12 * i, d->text + have, (uint32_t)(sizeof d->text - have))) return FAILED;
        have += strlen(d->text + have);
    }
    d->cls = cls, d->id_no = id_no, d->met = load;
    return SHOW;
}
static int diaries(void) {
    static uint8_t rows[8 * DIARIES_MOST], was[8 * DIARIES_MOST];
    static int order[DIARIES_MOST];
    static Buf b;
    uint32_t at, id_no;
    int fresh = 0, checked = 0, many = 0;
    int n = ue_list(AT(me, JOURNAL), DIARIES_MOST, &at);
    if (n == DIARIES_MOST) at += 8 * (g32(AT(me, JOURNAL) + 4) - DIARIES_MOST); /* the newest are last */
    if (n < 0 || (n && !mem_read(at, rows, 8u * (uint32_t)n))) return FAILED;
    if (n == journal_n && !memcmp(rows, was, 8u * (uint32_t)n)) return SHOW; /* nothing new */
    for (int i = 0; i < n; i++) {
        uint32_t cls = g32(rows + 8 * i);
        if (!cls) continue;
        int k = 0;
        while (k < ndiaries && (diaries_[k].cls != cls || diaries_[k].met != load)) k++;
        if (k == ndiaries) {
            if (++checked > 60) return WAIT; /* the rest goes on from here */
            if (!mem_u32(cls + OBJ_NAME, &id_no)) return FAILED;
            for (k = 0; k < ndiaries && (diaries_[k].cls != cls || diaries_[k].id_no != id_no);) k++;
            if (k < ndiaries) diaries_[k].met = load;
        }
        if (k == ndiaries) {
            if (!ue_from(LOG, cls)) { if (!ue_from(ITEM, cls)) return FAILED; continue; } /* recipes are in the same list */
            if (++fresh > 16) return WAIT;
            if (k == DIARIES_MOST) { ndiaries = 0; return WAIT; }
            NEED(read_diary(cls, id_no, &diaries_[k]));
            ndiaries++;
        }
        int again = 0;
        for (int j = 0; j < many; j++) again |= order[j] == k;
        if (!again) order[many++] = k;
    }
    size_t size = 0;
    int from = many;
    while (from && (size += strlen(diaries_[order[from - 1]].text) + 500) < DIARIES_BYTES) from--;
    b = begin();
    put(&b, "\"list\":[");
    for (int i = from, some = 0; i < many; i++) {
        const Diary *d = &diaries_[order[i]];
        if (!d->text[0]) continue;
        put(&b, "%s{\"id\":", some++ ? "," : ""), put_text(&b, d->id), put(&b, ",\"name\":"), put_text(&b, d->name[0] ? d->name : d->id);
        put(&b, ",\"kind\":\"%s\"", d->radio ? "radio" : "diary");
        field_text(&b, "who", d->who), field_text(&b, "face", d->face), field_text(&b, "place", d->place), field_text(&b, "date", d->date);
        put(&b, ",\"text\":"), put_text(&b, d->text), put(&b, "}");
    }
    put(&b, "]");
    static int told = -1;
    if (told != many) told = many, plat_log("diaries: %d received, %d told", many, many - from);
    set(DIARIES_T, &b);
    memcpy(was, rows, 8u * (uint32_t)n), journal_n = n;
    return SHOW;
}

/* ------------------------------------------------------------------ one look at the game */
static const struct { int (*look)(void); int step, topic; const char *why; } part[] = {
    { place, PLACE_S, PLACE_T, "the level and the goals could not be read" },
    { weapons, WEAPONS_S, WEAPONS_T, "the weapons could not be read" },
    { genes, GENES_S, GENES_T, "the plasmids could not be read" },
    { diaries, DIARIES_S, DIARIES_T, "the diaries could not be read" },
};
#define NPARTS 4
static const uint8_t turns[] = { 0, 1, 0, 2, 0, 1, 0, 3 }; /* the room and the goals every other time, then the weapons */
static int fails, blips, stopped, turn, late, part_fails[NPARTS], part_off[NPARTS];
static uint32_t off_at[NPARTS], failing[NPARTS]; /* since when */
static uint32_t unmet;                      /* since when there is no player; 0: there is one */
static int waits[NPARTS];                   /* parts that are not done yet */
static int away;                            /* there was a player, and now there is none, since gone_at */
static uint32_t gone_at, met, met_at, world;
static float clock_was;                     /* how long the level had been played */

/* After a load, also one that nobody saw, another class may be where one was */
static void look_anew(void) { ue_forget(), nmet_kinds = nmet_genes = 0, load++; }

static void stop(const char *why) {
    stopped = 1;
    plat_log("stopped reading: %s", why);
    for (int i = VITALS; i < NTOPICS; i++) forget(i);
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps();
    status("stopped");
}
static void nobody_there(uint32_t now) { /* the menu, or a loading screen: then what is on the page stays for a while */
    if (!unmet) unmet = now ? now : 1;
    if (pawn && !away && now - unmet < BLINK_MS) return; /* for a moment there may be none in the middle of a level */
    if (pawn && !away) away = 1, gone_at = now, status("loading");
    if (pawn && now - gone_at <= GONE_MS) return;
    for (int i = VITALS; i < NTOPICS; i++) forget(i);
    pawn = 0, away = 0;
    status("menu");
}
/* Another player, or the same one after a load. A new session, so that nothing of the last one stays on the page. */
static void someone(uint32_t p) {
    for (int i = VITALS; i < NTOPICS; i++) forget(i);
    for (int i = PLACE_S; i <= DIARIES_S; i++) step[i] = 0;
    session_new();
    steps();
    pawn = p, away = turn = 0, late = NPARTS - 1, nbag = journal_n = -1, nthings = 0; /* the diaries are known by their place and name */
    for (int i = 0; i < NPARTS; i++) waits[i] = 1;
    memset(part_fails, 0, sizeof part_fails), memset(part_off, 0, sizeof part_off);
}

/* The one who is played: engine, client, window, controller, pawn. SHOW with 0: nobody. */
static int find_player(uint32_t *out) {
    uint8_t views[8], c[0x800];
    uint32_t p;
    *out = 0;
    if (!mem_u32(base + ENGINE_AT, &p)) return FAILED;
    if (p < 0x10000 || !mem_u32(p + ENGINE_CLIENT, &p) || p < 0x10000 || !mem_read(p + CLIENT_VIEWS, views, 8)) return SHOW;
    if (g32(views) < 0x10000 || g32(views + 4) < 1 || g32(views + 4) > 8 || !mem_u32(g32(views), &p) || p < 0x10000) return SHOW;
    if (!mem_u32(p + VIEW_PLAYER, &p) || p < 0x10000) return SHOW;
    int r = ue_object(CONTROL, p, c, sizeof c);
    if (r == WAIT) return WAIT;
    if (r == SHOW) *out = U32(c, CONTROL_PAWN);
    return SHOW;
}
/* The file the level came from is the outermost thing it is in */
static int level_file(uint32_t level, char name[64]) {
    uint32_t up;
    for (int i = 0; i < 6; i++) {
        if (!mem_u32(level + OBJ_OUTER, &up)) return 0;
        if (!up) return ue_name_of(level, name);
        level = up;
    }
    return 0;
}

static void tick(void) {
    static const int mine[] = { PLAYER, SPAWN, PAWN, ACTOR };
    uint32_t p, now = plat_ms(), cls;
    ue_round();
    int r = find_player(&p);
    if (r == WAIT) { ue_find(120); return; }
    if (r == FAILED) {
        if (++fails >= 3 && plat_alive()) stop("the game's memory could not be read");
        return;
    }
    fails = 0;
    if (ue_bad(CONTROL)) {
        step_to(PLAYER_S, 2, "the game keeps its values otherwise than expected; see the log");
        stop("the game keeps its values otherwise than expected");
        return;
    }
    if (p < 0x10000) { met = 0, look_anew(), nobody_there(now); return; }
    if (p != met) { look_anew(), met = p, met_at = now, blips = 0; return; } /* a new player is left alone for a moment */
    if (now - met_at < TICK_MS) return;
    /* While a level goes away the pointer may show at anything. That is no reason to stop for good, only to wait */
    if (!mem_u32(p + OBJ_CLASS, &cls) || !ue_from(PLAYER, cls)) {
        if (++blips == 3) odd("the player, for now", p);
        if (blips >= 3) look_anew(), nobody_there(now);
        return;
    }
    uint32_t end = 0;
    int wait = 0;
    for (size_t i = 0; i < sizeof mine / sizeof *mine; i++) {
        r = ue_class(mine[i], cls);
        if (r == FAILED && ue_from(mine[i], cls)) {
            step_to(PLAYER_S, 2, "the game keeps its values otherwise than expected; see the log");
            stop("the game keeps its values otherwise than expected");
            return;
        }
        wait |= r != SHOW;
        if (ue_end(mine[i]) > end) end = ue_end(mine[i]);
    }
    if (wait) { ue_find(120); return; }
    if (end > sizeof me || !mem_read(p, me, end)) {
        if (++blips >= 3) nobody_there(now);
        return;
    }
    blips = 0;
    char map[64];
    uint32_t level = U32(me, LEVEL);
    if (level != world) ue_forget_names();
    if (level < 0x10000 || !level_file(level, map)) { look_anew(), nobody_there(now); return; }
    if (strcmp(map_name, map)) plat_log("map: %s", map), strcpy(map_name, map);
    if (ue_same(map, "Entry") || ue_same(map, "Index")) { nobody_there(now); return; } /* the menu's own worlds */
    uint32_t info, clock_bits;
    float clock = 0;
    if (!mem_u32(level + OBJ_CLASS, &info)) return;
    if (ue_class(LEVELINFO, info) == SHOW && mem_u32(level + ue_at[LEVEL_TIME], &clock_bits)) memcpy(&clock, &clock_bits, 4);
    /* after a loading screen it may be at the same place as before; a clock that goes back tells of one that nobody saw */
    int back = clock > 0 && clock < clock_was - 1;
    if (clock > 0) clock_was = clock;
    if (p != pawn || away || level != world || back) {
        look_anew();
        clock_was = 0;
        someone(p);
        world = level;
        plat_log("player: found");
    }
    unmet = 0;
    status("playing"), step_to(PLAYER_S, 1, NULL);
    vitals();
    if (ue_find(100)) return; /* new classes first: the parts wait for them */
    int k = -1;
    for (int i = 0; turn % 3 && k < 0 && i < NPARTS; i++) { /* twice of three times one that is not done yet, if there is one */
        int j = (late + 1 + i) % NPARTS;
        if (waits[j] && !part_off[j]) k = late = j;
    }
    if (k == NPARTS - 1 && turn % 4) /* the diaries are many: the others go before them */
        for (int j = 0; j < NPARTS - 1; j++) if (waits[j] && !part_off[j]) k = late = j;
    static unsigned round;
    turn++;
    if (k < 0) k = turns[round++ % sizeof turns];
    if (part_off[k]) {
        if (now - off_at[k] < RETRY_MS) return;
        if (!waits[k]) look_anew(); /* what it knew may be wrong */
        waits[k] = 1;
        r = part[k].look();
        if (r == FAILED) off_at[k] = now, waits[k] = 0;
        if (r == SHOW) part_off[k] = part_fails[k] = waits[k] = 0, step_to(part[k].step, 1, NULL);
        return;
    }
    r = part[k].look();
    waits[k] = r != SHOW;
    if (r == SHOW) part_fails[k] = 0, step_to(part[k].step, 1, NULL);
    if (r != FAILED) return;
    /* a level that goes away in the middle of a look is no failure */
    if (find_player(&p) != SHOW || p != pawn) return;
    if (!part_fails[k]++) failing[k] = now;
    if (part_fails[k] < 3 || now - failing[k] < PATIENCE_MS) return;
    part_off[k] = 1, off_at[k] = now, waits[k] = 0, forget(part[k].topic), step_to(part[k].step, 2, part[k].why);
}

/* ------------------------------------------------------------------ finding the game */
static void new_session(void) {
    for (int i = VITALS; i < NTOPICS; i++) forget(i);
    session_new();
    pawn = met = world = 0, clock_was = 0, ndiaries = 0, unmet = 0, fails = stopped = away = 0, map_name[0] = 0;
    steps_clear();
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\"");
    set(HELLO, &b);
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    (void)game_dir, (void)own_dir, (void)again;
    uint32_t pid = 0, seen = 0, look = plat_ms(), next = look;
    int live = 0, tries = 0, was = 0;
    new_session();
    if (link_token_missing()) plat_log("link: DroidDeck gave no token; is the companion turned on for this game?");
    while (!plat_quit()) {
        int link = link_poll();
        uint32_t now = plat_ms();
        if (!link) { /* nobody is looking: the game is left alone */
            was = 0;
            plat_sleep(250);
            continue;
        }
        if (!was) slow_from_now(), look_anew(); /* a load may have gone by unseen */
        was = 1;
        if (live && !plat_alive()) plat_log("game: closed"), plat_close(), live = 0, pid = 0, new_session();
        if (!live && (int32_t)(now - look) >= 0) {
            look = now + 1000;
            uint32_t p = plat_find(EXE_NAME);
            if (p != pid) {
                if (pid) new_session();
                pid = p, seen = now, tries = 0;
                if (p) plat_log("game: it is running");
            }
            uint32_t stamp, size;
            if (!pid) status("starting");
            else if (step[ATTACHED] == 2) status("stopped");
            else if (step[BUILD] == 2) status("unsupported");
            else if (now - seen < SETTLE_MS) status("starting");
            else if (!(base = (uint32_t)plat_module(pid, EXE_NAME)) || !plat_open(pid)) {
                if (++tries >= 3) step_to(ATTACHED, 2, "the game could not be opened for reading");
            } else if (!mem_program(base, &stamp, &size)) {
                plat_close();
                if (++tries >= 3) step_to(ATTACHED, 2, "the game's memory could not be read");
            } else {
                step_to(ATTACHED, 1, NULL);
                if (stamp == EXE_STAMP && size == EXE_SIZE) {
                    step_to(BUILD, 1, NULL), live = 1, next = now, ue_setup(base);
                    Buf b = begin();
                    put(&b, "\"exporter\":\"" EXPORTER "\",\"game\":\"" BUILD_NAME "\"");
                    set(HELLO, &b);
                } else plat_log("build: stamp %08x, size %x", stamp, size), step_to(BUILD, 2, "this version of the game is not known"), plat_close();
            }
        }
        if (live && !stopped && (int32_t)(now - next) >= 0) {
            next = now + TICK_MS;
            tick();
            const char *why = stopped ? NULL : too_slow_look();
            if (why) stop(why);
        }
        if (rate_look(10000)) steps();
        flush(link == 2);
        plat_sleep(50);
    }
    plat_close();
}
