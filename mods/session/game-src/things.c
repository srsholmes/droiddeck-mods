#include "things.h"
#include "fields.h"
#include "shapes.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

#ifndef START_MS
#define START_MS 5000u     /* the level is left alone at first */
#endif
#ifndef MORE_MS
#define MORE_MS 5000u      /* looks so often whether another part of the level was loaded */
#endif
#ifndef PART_TIME
#define PART_TIME 4000u    /* ms spent in reads, not by the clock: after so much of it the page gets what there is, and the reading goes on */
#endif
#define LEVELS_MOST 64
#ifndef ACTORS_MOST
#define ACTORS_MOST 40000
#endif
#define PIECES_MOST 512
#define FIRST_ONES 3       /* things of one class are built alike: when the first ones have no rail and no mesh, the others are not asked */
#define ROWS_ONCE 256u     /* of one mesh that stands there many times, in one read */
#define LINE_MOST 48       /* points of one rail */

Thing things[THINGS_MOST];
int32_t knots[KNOTS_MOST][3];
int nthings, things_state, things_full, things_partly;
uint32_t things_found[NTHINGS];
const char *things_note, *shapes_note;
uint64_t things_quests, things_challenges;
Offer offers[OFFERS_MOST];
int noffers;

static int foliage, nknots, nlevels, nactors, in_actor, npieces, in_piece, placed, misses, strays, doubt, changed, cut_short, parts_good, parts_bad;
static enum { LISTS, ACTORS, WALK } doing;
static uint64_t levels[LEVELS_MOST], cur, actors[ACTORS_MOST], pieces[PIECES_MOST + 1];
static uint32_t since, checked, reads, began, spent, going, unseen; /* spent: ms in reads for all of it, going: since the page got something */

static struct { uint64_t at; Mesh m; uint8_t good; } shape[4096];
static struct { uint64_t rows; uint32_t left; Mesh m; Place p; } many;

/* Classes that were met. What a thing is, is asked of its class once */
enum { OF_GRIND, OF_MESH, OF_EVENT, OF_WAY, OF_TRANSIT, OF_SHOP, OF_QUEST, OF_QUESTS, OF_CHALLENGES, OF_FOLIAGE, OF_FAR, OF_NONE };
static const char *const names[] = { "GrindSplineComponent", "StaticMeshComponent", "SkateEventLocationTriggerBox", "LoadLevelTrigger", "TransitNode", "SkateShop", "QuestGiver",
                                     "QuestManager", "ChallengeManager", "InstancedFoliageActor", "LODActor" /* many things in one, for when they are far away */ };
typedef struct { uint64_t cls; uint8_t of, seen, has; } Met;
static Met met[1024], *owner;
static Met *met_look(uint64_t cls) {
    Met *m = &met[(cls >> 4 ^ cls >> 14) % 1024];
    if (m->cls == cls) return m;
    int k = ue_kind(cls, names, OF_NONE);
    if (k < 0) return NULL;
    *m = (Met){ cls, (uint8_t)k, 0, 0 };
    return m;
}

static void off(const char *why) {
    things_state = THINGS_OFF, things_note = why, nthings = nknots = 0;
    boxes_clear(), shapes_note = why;
    memset(things_found, 0, sizeof things_found);
    plat_log("the level's things: off, %s", why);
}
void things_clear(uint32_t now) {
    nthings = nknots = nlevels = nactors = in_actor = npieces = in_piece = placed = misses = strays = doubt = changed = things_full = things_partly = parts_good = parts_bad = 0;
    things_state = THINGS_WAITING, things_note = shapes_note = NULL, doing = LISTS, many.left = 0;
    since = checked = began = now, reads = spent = going = unseen = 0, cur = 0, owner = NULL;
    things_quests = things_challenges = 0, noffers = 0, boxes_clear(), memset(shape, 0, sizeof shape);
    memset(things_found, 0, sizeof things_found), memset(met, 0, sizeof met);
}

/* ------------------------------------------------------------------ where something is */
static int place_of(uint64_t piece, Place *p) {
    uint8_t b[WORLD_SIZE];
    return ue_ptr(piece) && mem_read(piece + WORLD_AT, b, sizeof b) && place_from(b, p);
}
static int knot(const float at[3]) {
    if (nknots == KNOTS_MOST) return things_full = 1, 0;
    for (int i = 0; i < 3; i++) {
        if (!(fabsf(at[i]) < WORLD_CM)) return 0;
        knots[nknots][i] = (int32_t)lroundf(at[i] / 10);
    }
    return nknots++, 1;
}
static Thing *thing(int kind, int from) {
    if (nthings == THINGS_MOST) { things_full = 1, nknots = from; return NULL; }
    Thing *t = &things[nthings++];
    *t = (Thing){ .kind = (uint8_t)kind, .from = (uint32_t)from, .n = (uint16_t)(nknots - from), .part = cur };
    things_found[kind]++;
    return t;
}

/* ------------------------------------------------------------------ what it is */
static float between(const uint8_t *a, const uint8_t *b, int i, float d, float t) { /* on the curve from one point to the next, d further on */
    float t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ue_float(a + 4 + 4 * i) + (t3 - 2 * t2 + t) * d * ue_float(a + 0x1C + 4 * i) + (3 * t2 - 2 * t3) * ue_float(b + 4 + 4 * i) +
           (t3 - t2) * d * ue_float(b + 0x10 + 4 * i);
}
static int grind(uint64_t piece) { /* FAILED: it is not built as expected */
    static uint8_t o[0x1000], k[KNOT * 200];
    Place p;
    uint64_t at;
    int from = nknots;
    int r = ue_object(GRIND, piece, o, sizeof o);
    if (r != SHOW) return r;
    if (!BIT_OF(o, CAN_GRIND)) return SHOW;
    int kind = AT(o, GRIND_TYPE)[0] == GRIND_IS_RAIL ? RAIL : LEDGE;
    if (AT(o, GRIND_TYPE)[0] > GRIND_IS_RAIL) return FAILED;
    r = ue_object(SPLINE, piece, o, sizeof o);
    if (r != SHOW) return r;
    int n = ue_list(AT(o, CURVES), 4096, &at), loops = AT(o, CURVES)[CURVE_LOOPS] & 1;
    if (n < 0) return FAILED;
    if (n > 200) things_full = 1; /* longer than any that is drawn by hand */
    if (n < 2 || n > 200) return SHOW;
    if (!place_of(piece, &p) || !mem_read(at, k, KNOT * (uint32_t)n)) return FAILED;
    for (int i = 0; i < n; i++) if (k[KNOT * i + 0x28] > 5 || (i && !(ue_float(k + KNOT * i) > ue_float(k + KNOT * (i - 1))))) return FAILED;
    int parts = n <= LINE_MOST / 4 ? 4 : n <= LINE_MOST / 2 ? 2 : 1, every = (n + LINE_MOST - 2) / (LINE_MOST - 1);
    float way = 0, a[3], b[3] = { 0 };
    for (int i = 0; i < n; i += every) {
        const uint8_t *one = k + KNOT * i, *next = i + 1 < n ? one + KNOT : NULL;
        int pieces_of = every == 1 && next && one[0x28] && one[0x28] != 2 ? parts : 1;
        for (int j = 0; j < pieces_of; j++) {
            for (int x = 0; x < 3; x++) a[x] = j ? between(one, next, x, ue_float(next) - ue_float(one), (float)j / (float)pieces_of) : ue_float(one + 4 + 4 * x);
            place_turn(&p, a, a);
            if (!knot(a)) return nknots = from, things_full ? SHOW : FAILED;
            if (i || j) way += hypotf(hypotf(a[0] - b[0], a[1] - b[1]), a[2] - b[2]);
            memcpy(b, a, sizeof b);
        }
        if (i + every >= n && i != n - 1) i = n - 1 - every; /* never without the last one */
    }
    if (loops) { /* and back to the first one */
        const uint8_t *one = k + KNOT * (n - 1);
        float d = ue_float(AT(o, CURVES) + CURVE_LOOPS + 4);
        int pieces_of = one[0x28] && one[0x28] != 2 ? parts : 1;
        for (int j = 1; j < pieces_of; j++) {
            for (int x = 0; x < 3; x++) a[x] = between(one, k, x, d > 0 && d < 1000 ? d : 1, (float)j / (float)pieces_of);
            place_turn(&p, a, a);
            if (!knot(a)) return nknots = from, things_full ? SHOW : FAILED;
        }
    }
    if (loops && nknots < KNOTS_MOST) memcpy(knots[nknots++], knots[from], sizeof knots[0]);
    if (way < 20) return nknots = from, SHOW;
    thing(kind, from);
    return SHOW;
}
static int marker(uint64_t actor, const uint8_t *head, int of) {
    static uint8_t o[0x1000];
    Place p;
    char name[120] = "";
    int from = nknots;
    if (of == OF_EVENT) {
        int r = ue_object(EVENT, actor, o, sizeof o);
        if (r != SHOW) return r;
        if (AT(o, EVENT_TYPE)[0] != EVENT_IS_CHALLENGE) return SHOW;
        ue_name(AT(o, EVENT_ID), name);
    }
    if (of == OF_QUEST) {
        int r = ue_object(GIVER, actor, o, sizeof o);
        if (r == WAIT) return r;
        if (r == SHOW) ue_name(AT(o, GIVER_ID), name);
        static uint8_t w[0x1000];
        uint8_t list[8 * 16];
        uint64_t at;
        if ((r = ue_object(PATRON, actor, w, sizeof w)) == WAIT) return r;
        int n = r == SHOW ? ue_list(AT(w, GIVER_QUESTS), 16, &at) : 0;
        if (n > 0 && name[0] && mem_read(at, list, 8u * (uint32_t)n))
            for (int i = 0; i < n && noffers < OFFERS_MOST; i++) if (ue_ptr(g64(list + 8 * i))) {
                offers[noffers] = (Offer){ g64(list + 8 * i), cur, "" };
                snprintf(offers[noffers++].giver, sizeof offers->giver, "%.63s", name);
            }
    }
    if (of == OF_TRANSIT) { /* without its tag it still is a way to other levels */
        int r = ue_object(STOP, actor, o, sizeof o);
        if (r == WAIT) return r;
        if (r == SHOW) ue_name(AT(o, STOP_TAG), name);
    }
    if (!place_of(PTR(head, PLACED_ROOT), &p) || !knot(p.at)) return things_full ? SHOW : FAILED;
    Thing *t = thing(of == OF_EVENT ? CHALLENGE : of == OF_SHOP ? SHOP : of == OF_QUEST ? QUEST : WAY_OUT, from);
    if (t) memcpy(t->name, name, sizeof name);
    return SHOW;
}

/* ------------------------------------------------------------------ the shapes */
static int grows(const uint8_t *o) { /* by its name: of a level that doesn't paint its trees, but puts them there one by one */
    static const char *const words[] = { "tree", "bush", "spruce", "shrub", "hedge" };
    char s[64];
    if (!ue_name(o + OBJ_NAME, s)) return 0;
    for (char *c = s; *c; c++) if (*c >= 'A' && *c <= 'Z') *c += 32;
    for (size_t i = 0; i < sizeof words / sizeof *words; i++) {
        const char *at = strstr(s, words[i]);
        if (at && !(at > s && at[-1] == 's') && strncmp(at + strlen(words[i]), "t", 1)) return 1; /* no street */
    }
    return 0;
}
static const Mesh *shape_of(uint64_t mesh, int *r) {
    static uint8_t o[0x400];
    uint32_t k = (uint32_t)(mesh >> 4 ^ mesh >> 15) % 4096;
    if (shape[k].at == mesh) return *r = SHOW, shape[k].good ? &shape[k].m : NULL;
    if ((*r = ue_kept(SHAPE, mesh, o, sizeof o)) != SHOW) return NULL;
    Mesh *m = &shape[k].m;
    for (int i = 0; i < 3; i++) m->origin[i] = ue_float(AT(o, SHAPE_BOUNDS) + 4 * i), m->half[i] = ue_float(AT(o, SHAPE_BOUNDS) + 12 + 4 * i);
    char called[64];
    m->what = ue_name(o + OBJ_NAME, called) ? what_is(called) : PLAIN;
    m->green = grows(o), shape[k].at = mesh, shape[k].good = 1;
    for (int i = 0; i < 3; i++) if (!(fabsf(m->origin[i]) < WORLD_CM) || !(m->half[i] >= 0 && m->half[i] < WORLD_CM)) shape[k].good = 0;
    return shape[k].good ? m : NULL;
}
/* A piece that has a mesh, painted into the level as foliage or not: SHOW when that is done with, FAILED when it is none. `o` then holds its head, if it could be read */
static int mesh_piece(uint64_t piece, uint8_t *o, uint32_t room, int painted) {
    static uint8_t w[0x1000];
    Place p;
    int r;
    if (shapes_note) return FAILED;
    if ((r = ue_object(PIECE, piece, o, room)) != SHOW) return r;
    if (!ue_ptr(PTR(o, PIECE_SHAPE))) return SHOW;
    if (!ue_at[JOINT_HIDDEN] && (r = ue_object(JOINT, piece, w, sizeof w)) != SHOW) return r == WAIT ? WAIT : SHOW;
    if (ue_at[JOINT_HIDDEN] > ue_at[PIECE_SHAPE] || ue_at[JOINT_SHOWN] > ue_at[PIECE_SHAPE] || !BIT_OF(o, JOINT_SHOWN) || BIT_OF(o, JOINT_HIDDEN)) return unseen++, SHOW;
    if (ue_at[PIECE_SHAPE] < WORLD_AT + WORLD_SIZE || !place_from(o + WORLD_AT, &p)) return SHOW;
    const Mesh *known = shape_of(PTR(o, PIECE_SHAPE), &r);
    if (r == WAIT || !known) return r == WAIT ? WAIT : SHOW;
    Mesh m = *known;
    m.green |= painted;
    /* most are alone: their class tells that without another read */
    static struct { uint64_t cls; int alone; } kind[64];
    static const char *const crowd[] = { "InstancedStaticMeshComponent" };
    uint64_t of = g64(o + OBJ_CLASS);
    uint32_t k = (uint32_t)(of >> 4 ^ of >> 11) % 64;
    if (kind[k].cls != of) kind[k].alone = ue_kind(of, crowd, 1), kind[k].cls = kind[k].alone < 0 ? 0 : of;
    if (kind[k].alone == 1) return boxes_take(cur, &m, &p, NULL), SHOW;
    if ((r = ue_object(MANY, piece, w, sizeof w)) == WAIT) return WAIT;
    if (r == FAILED) return boxes_take(cur, &m, &p, NULL), SHOW;
    uint64_t at;
    int n = ue_list(AT(w, ROWS), 200000, &at);
    if (n > 0) many.rows = at, many.left = (uint32_t)n, many.m = m, many.p = p;
    return SHOW;
}
static void many_look(void) {
    static uint8_t b[ROWS_ONCE * ROW_SIZE];
    uint32_t n = many.left < ROWS_ONCE ? many.left : ROWS_ONCE;
    if (!mem_read(many.rows, b, n * ROW_SIZE)) { many.left = 0; return; }
    for (uint32_t i = 0; i < n; i++) boxes_take(cur, &many.m, &many.p, b + i * ROW_SIZE);
    many.rows += n * ROW_SIZE, many.left -= n;
}

/* ------------------------------------------------------------------ one step: a few reads at most */
static uint32_t again_at;
static void missed(const char *why) { /* the level may be changing just now */
    again_at = plat_ms() + 1000;
    if (++misses >= 5) off(why);
}
/* A few odd ones may be on their way out of the level. Many mean that this part of it was just unloaded, or that they are
 * built otherwise: the list of parts tells which */
static void stray(void) { if (++strays > 50 && strays * 2 > in_actor) doubt = 1, doing = LISTS, npieces = in_piece = 0, owner = NULL; }
static void drop(uint64_t part) { /* what was found in it goes */
    int n = 0, k = 0, had = nboxes;
    boxes_drop(part), changed |= had != nboxes;
    for (int i = 0; i < nthings; i++) {
        if (things[i].part == part) { things_found[things[i].kind]--, changed = 1; continue; }
        memmove(knots[k], knots[things[i].from], sizeof knots[0] * things[i].n);
        things[n] = things[i], things[n].from = (uint32_t)k, k += things[n++].n;
    }
    nthings = n, nknots = k;
    for (n = 0, k = 0; k < noffers; k++) if (offers[k].part != part) offers[n++] = offers[k];
    noffers = n;
}

static void pieces_put(uint64_t p) { /* once */
    for (int i = 0; i < npieces; i++) if (pieces[i] == p) return;
    if (npieces < PIECES_MOST) pieces[npieces++] = p;
}
static void pieces_take(const uint8_t *list) {
    uint8_t b[8 * PIECES_MOST];
    uint64_t at;
    int n = ue_list(list, PIECES_MOST, &at);
    if (g32(list + 8) > PIECES_MOST) cut_short = 1;
    if (n <= 0 || !mem_read(at, b, 8u * (uint32_t)n)) return;
    for (int i = 0; i < n; i++) pieces_put(g64(b + 8 * i));
}
static void step_on(uint64_t level, uint64_t root, uint32_t now) {
    static uint8_t o[0x1000];
    uint8_t b[8 * LEVELS_MOST];
    uint64_t at;
    int r;
    if (!placed) { /* is the place of a piece where it is thought to be? The skater's own is known */
        Place p;
        uint8_t w[WORLD_AT + WORLD_SIZE];
        if (ue_at[LOCATION] + 12 > WORLD_AT || !mem_read(root, w, sizeof w) || !place_from(w + WORLD_AT, &p)) { missed("places in the level are not kept as expected"); return; }
        for (int i = 0; i < 3; i++) if (!(fabsf(ue_float(AT(w, LOCATION) + 4 * i) - p.at[i]) < 30)) { missed("places in the level are not kept as expected"); return; }
        placed = 1, misses = 0;
        return;
    }
    if (doing == LISTS) {
        if (!mem_read(level + OBJ_OUTER, b, 8) || (r = ue_object(WORLD, g64(b), o, sizeof o)) == FAILED) { missed("the level's parts were not found"); return; }
        if (r == WAIT) return;
        int n = ue_list(AT(o, LEVELS), LEVELS_MOST, &at);
        if (n <= 0 || !mem_read(at, b, 8u * (uint32_t)n)) { missed("the level's parts were not found"); return; }
        for (int k = nlevels - 1; k >= 0; k--) { /* gone again? */
            int there = 0;
            for (int i = 0; i < n; i++) there |= g64(b + 8 * i) == levels[k];
            if (!there) drop(levels[k]), levels[k] = levels[--nlevels];
            else if (doubt && levels[k] == cur) { off("what the level holds is not built as expected"); return; }
        }
        doubt = 0;
        for (int i = 0; i < n; i++) {
            int had = !ue_ptr(g64(b + 8 * i));
            for (int k = 0; k < nlevels; k++) had |= levels[k] == g64(b + 8 * i);
            if (had) continue;
            if (nlevels == LEVELS_MOST) { things_full = 1; break; }
            cur = levels[nlevels++] = g64(b + 8 * i), doing = ACTORS, many.left = 0, ue_afresh(), things_state = THINGS_READING, changed = 1;
            return;
        }
        if (parts_bad && !parts_good) { off("the list of what the level holds was not found"); return; }
        things_state = THINGS_DONE, checked = now, misses = 0;
        return;
    }
    if (doing == ACTORS) {
        if ((r = ue_object(LEVEL, cur, o, sizeof o)) == WAIT) return;
        int n = r == SHOW && ue_at[LEVEL_WORLD] >= OBJ_HEAD + LEVEL_ACTORS ? ue_list(AT(o, LEVEL_WORLD) - LEVEL_ACTORS, ACTORS_MOST + 1, &at) : -1;
        if (n > ACTORS_MOST) n = ACTORS_MOST, things_full = 1;
        if (n < 0 || (n && !mem_read(at, actors, 8u * (uint32_t)n))) { /* it may have been unloaded just now: then it is in the level's list no more */
            if (misses < 4) { nlevels--, doing = LISTS, missed("the list of what the level holds was not found"); return; }
            plat_log("a part of the level can't be read, it is left out");
            misses = 0, things_full = 1, n = 0;
            if (++parts_bad >= 3 && !parts_good) { off("the list of what the level holds was not found"); return; }
        } else misses = 0, parts_good |= n > 0;
        nactors = n, in_actor = strays = 0, doing = WALK;
        return;
    }
    if (many.left) { many_look(); return; }
    if (in_piece < npieces) {
        uint64_t p = pieces[in_piece++];
        if (!ue_ptr(p)) return;
        memset(o, 0, OBJ_HEAD);
        if ((r = mesh_piece(p, o, sizeof o, foliage)) == WAIT) { in_piece--; return; }
        if (r == SHOW) { if (owner) owner->has = 1; return; }
        if (!g64(o + OBJ_CLASS) && !mem_read(p, o, OBJ_HEAD)) return; /* at the end of what can be read */
        Met *m = met_look(g64(o + OBJ_CLASS));
        if (!m || m->of != OF_GRIND) return;
        if (owner) owner->has = 1;
        if (cut_short) things_full = 1;
        if ((r = grind(p)) == WAIT) in_piece--; /* its class is known now */
        if (r == FAILED) stray();
        return;
    }
    npieces = in_piece = cut_short = foliage = 0, owner = NULL;
    if (in_actor == nactors) { doing = LISTS; return; }
    uint64_t a = g64((const uint8_t *)&actors[nactors - 1 - in_actor++]); /* from the end: what the game itself put there comes last, and its managers are needed first */
    if (!ue_ptr(a)) return;
    if ((r = ue_object(PLACED, a, o, sizeof o)) == WAIT) { in_actor--; return; }
    if (r == FAILED || g64(o + OBJ_OUTER) != cur) { stray(); return; }
    Met *m = met_look(g64(o + OBJ_CLASS));
    if (!m || m->of == OF_FAR) return;
    if (m->of == OF_QUESTS) { things_quests = a; return; }
    if (m->of == OF_CHALLENGES) { things_challenges = a; return; }
    if (m->of == OF_FOLIAGE) { /* its pieces hang on its root */
        static uint8_t w[0x1000];
        foliage = 1, pieces_take(AT(o, ADDED));
        if ((r = ue_object(JOINT, PTR(o, PLACED_ROOT), w, sizeof w)) == WAIT) { in_actor--, npieces = 0; return; }
        if (r == SHOW) pieces_take(AT(w, JOINT_CHILDREN));
        pieces_put(PTR(o, PLACED_ROOT));
        return;
    }
    if (m->of != OF_NONE) {
        if ((r = marker(a, o, m->of)) == WAIT) in_actor--;
        if (r == FAILED) stray();
        return;
    }
    pieces_take(AT(o, ADDED));
    if (m->has || m->seen < FIRST_ONES) {
        if (!m->has) m->seen++;
        owner = m;
        pieces_take(AT(o, BUILT));
    }
    pieces_put(PTR(o, PLACED_ROOT));
}

int things_due(uint32_t now) {
    return things_state != THINGS_OFF && now - since >= START_MS && (things_state != THINGS_DONE || now - checked >= MORE_MS) && !(misses && (int32_t)(now - again_at) < 0);
}
int things_look(uint64_t level, uint64_t root, uint32_t now) {
    uint32_t from = ue_reads, ms = ue_ms;
    if (things_state == THINGS_DONE) reads = spent = going = 0, began = now;
    int was = things_state;
    step_on(level, root, now);
#ifdef WATCH
    static uint32_t steps, said; steps++;
    if (now - said > 5000) said = now, plat_log("watch: %u steps, %u reads, doing %d, actor %d of %d, piece %d of %d, part %d, %d boxes, going %u", steps, reads, doing, in_actor, nactors, in_piece, npieces, nlevels, nboxes, going);
#endif
    reads += ue_reads - from, spent += ue_ms - ms, going += ue_ms - ms;
    if (things_state != THINGS_OFF && ue_odd(WORLD, GIVER)) off("a field that is needed is not in this version; see the log");
    if (!shapes_note && ue_odd(PIECE, JOINT)) shapes_note = "a field that is needed is not in this version; see the log", boxes_clear(), many.left = 0, changed = 1;
    if (things_state == THINGS_READING && going >= PART_TIME) {
        going = 0;
        if (was == THINGS_READING && (nthings || nboxes)) return plat_log("the level's things: %d marks and %d shapes so far, %u reads", nthings, nboxes, reads), things_partly = 1;
    }
    if (things_state == was && !(was == THINGS_DONE && changed)) return 0;
    if (things_state == THINGS_DONE) changed = things_partly = 0;
    if (things_state == THINGS_DONE) {
        static int told;
        if (told++ < 40) plat_log("the level's things: %u rails, %u ledges, %u challenges, %u ways out, %u shops, %u quest givers, %d shapes (%u not shown) in %d parts, %u reads that took %u ms, in %u s%s",
                                  things_found[RAIL], things_found[LEDGE], things_found[CHALLENGE], things_found[WAY_OUT], things_found[SHOP], things_found[QUEST], nboxes, unseen,
                                  nlevels, reads, spent, (now - began) / 1000, things_full || boxes_full ? ", not all" : "");
    }
    return things_state != THINGS_READING || was == THINGS_WAITING;
}

/* ------------------------------------------------------------------ the probe */
#define PROBE_READS 30u
#define PROBE_CLASSES 64
#define PROBE_PLACES 5u
static int probing;
int probe_on;
static uint32_t probe_at, probe_n, probe_was;
static struct { char name[64]; uint32_t n; } tally[PROBE_CLASSES];
static int ntally;
static struct { uint64_t cls; int16_t to; } asked[4096];

void probe_setup(void) {
    char b[5];
    probe_on = probing = plat_own("probe.txt", 0, b, 5) && !memcmp(b, "probe", 5);
    probe_at = 0, ntally = 0;
    memset(asked, 0, sizeof asked), memset(tally, 0, sizeof tally);
    if (probing) plat_log("probe: on. It counts what the game holds, once, after the level's things were read");
}
static int has_word(const char *s) {
    static const char *const words[] = { "grind", "rail", "ledge", "spot", "gap", "marker", "questlocation", "questgiver", "skateevent", "pickable", "loadleveltrigger", "transitnode", "skateshop", "challenge", "historic" };
    char low[64];
    size_t i = 0;
    for (; s[i] && i < sizeof low - 1; i++) low[i] = (char)(s[i] >= 'A' && s[i] <= 'Z' ? s[i] + 32 : s[i]);
    low[i] = 0;
    for (size_t k = 0; k < sizeof words / sizeof *words; k++) if (strstr(low, words[k])) return 1;
    return 0;
}
static int wanted(uint64_t cls) { /* its place in the tally, or -1. What it comes from counts too: a level's own things have names of their own */
    size_t k = (cls >> 4 ^ cls >> 13) % 4096;
    if (asked[k].cls == cls) return asked[k].to;
    char s[64];
    int to = -1;
    if (!ue_name_of(cls, s)) return -1;
    for (int i = 0; i < ntally; i++) if (!strcmp(tally[i].name, s)) to = i;
    if (to < 0 && (has_word(s) || ue_kind(cls, names, OF_NONE) != OF_NONE) && ntally < PROBE_CLASSES) to = ntally, memcpy(tally[ntally++].name, s, sizeof s);
    asked[k].cls = cls, asked[k].to = (int16_t)to;
    return to;
}
static void probe_one(uint64_t p, uint32_t i) {
    uint8_t h[OBJ_HEAD], r[8];
    char s[64], in[64];
    Place at;
    if (!ue_ptr(p) || !mem_read(p, h, sizeof h) || g32(h + OBJ_INDEX) != i || (g32(h + OBJ_FLAGS) & FLAG_DEFAULTS)) return;
    int to = wanted(g64(h + OBJ_CLASS));
    if (to < 0 || ++tally[to].n > PROBE_PLACES) return;
    ue_name(h + OBJ_NAME, s), ue_name_of(g64(h + OBJ_OUTER), in);
    uint64_t piece = ue_is(p, "SceneComponent") ? p : ue_is(p, "Actor") && mem_read(p + ue_at[ROOT], r, 8) ? g64(r) : 0;
    if (place_of(piece, &at)) plat_log("probe: %s %s in %s at %.0f %.0f %.0f", tally[to].name, s, in, at.at[0], at.at[1], at.at[2]);
    else plat_log("probe: %s %s in %s", tally[to].name, s, in);
}
void probe_look(void) {
    if (!probing || things_state < THINGS_DONE) return;
    uint64_t row[PROBE_READS];
    uint32_t began = plat_ms(), from = ue_reads;
    if (!probe_at) probe_n = ue_objects(), probe_was = began, plat_log("probe: %u objects to go through", probe_n);
    uint32_t n = ue_rows(probe_at, row, PROBE_READS);
    for (uint32_t i = 0; i < n && ue_reads - from < 2 * PROBE_READS; i++) probe_one(row[i], probe_at++);
    if (!n) probe_at += PROBE_READS;
    if (probe_at < probe_n) return;
    probing = 0;
    for (int i = 0; i < ntally; i++) plat_log("probe: %u of %s", tally[i].n, tally[i].name);
    plat_log("probe: done, %u objects in %u s", probe_n, (plat_ms() - probe_was) / 1000);
}
