/* Reads Spyro Reignited Trilogy from outside and tells the page what it read. It only ever reads.
 *
 *   twice a second:  what the game is doing and where
 *   once a second,   the save in memory, which is what the game's own counters show: the level that is played, and every
 *   or less often:   ten seconds one other level in turn; all levels in a row when another save is played
 *
 * The save lists what was collected, nothing else. How much there is in a level is in the page (src/data/levels.ts).
 * fields.h says what is known of the game, ue.c reads Unreal's objects, the frame of this file is game-link/native. */
#include "fields.h"
#include "ue.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define EXPORTER "0.1.3"
#ifndef SETTLE_MS
#define SETTLE_MS 8000u /* the game's start is left alone */
#endif
#ifndef TICK_MS
#define TICK_MS 500u
#endif
#ifndef SAVE_MS
#define SAVE_MS 1000u
#endif
#ifndef OTHER_MS
#define OTHER_MS 10000u /* between two of the other levels: nothing changes there while another is played */
#endif
/* Reading the save may take a fourteenth of the time: a busy handheld or a large save makes it slower, never heavier */
#define WORK_MS 10u
#define REST 13u
#define NOWHERE_MS 5000u /* so long without a level that the last one is over */
#ifndef AGAIN_MS
#define AGAIN_MS 5000u /* between two searches for the table of names, which comes a while after the program */
#endif
#define NAME_TRIES 6

enum { HELLO, STEPS, STATUS, PLACE, LEVELS, HERE, SAVE_T, NTOPICS };
enum { ATTACHED, BUILD, NAMES, GAME_S, SAVE_S, NSTEPS };

const Helper *helper(void) {
    static const char *const watch[] = { GAME_EXE, "Spyro.exe", NULL };
    static const char *const topics[] = { "hello", "steps", "status", "place", "levels", "here", "save", NULL };
    static const char *const names[] = { "attached", "build", "names", "game", "save", NULL };
    static const Helper h = {
        .title = "Spyro Reignited Trilogy", .version = EXPORTER, .starter = "Spyro.exe", .game = GAME_EXE, .watch = watch, .linger_ms = 10000,
        .log = "SPYRODS.log", .port = 27501, .topics = topics, .steps = names, .steps_topic = STEPS,
        .calls = 500, .bytes = 1u << 20, .top = TOP_64,
    };
    return &h;
}

static uint64_t base;
static const char *where = "";
static void status(const char *now) {
    if (!strcmp(now, where)) return;
    plat_log("stage: %s", now);
    where = now;
    Buf b = begin();
    put(&b, "\"stage\":\"%s\"", now);
    set(STATUS, &b);
}

/* Long work calls this, so that DroidDeck hears from us all the same. 0: nobody listens any more. */
static int fresh;
static int breathe(void) {
    static uint32_t last;
    static int link = 1;
    uint32_t now = plat_ms();
    if (now - last < 250) return link;
    last = now;
    link = link_poll();
    if (link == 2) fresh = 1;
    if (link) flush(fresh), fresh = 0;
    return link;
}

/* ------------------------------------------------------------------ where things are */
enum { A_STATE, A_LEVEL, A_SAVER, NSTATE };
enum { A_SECTIONS, A_FLOATS, NSAVE };
static Field in_world[] = { { F_GAME_STATE, -1 } };
static Field in_state[] = { { F_STATE, -1 }, { F_LEVEL, -1 }, { F_SAVER, -1 } };
static Field in_saver[] = { { F_SAVE, -1 } };
static Field in_save[] = { { F_SECTIONS, -1 }, { F_FLOATS, -1 } };
typedef struct { uint64_t cls; int good; Field *f; int n; const char *what; } Known;
static Known of_world = { 0, 0, in_world, 1, "world" }, of_state = { 0, 0, in_state, NSTATE, "game state" };
static Known of_saver = { 0, 0, in_saver, 1, "saver" }, of_save = { 0, 0, in_save, NSAVE, "save" };

/* Whether this object is of a class whose fields we know. They are looked up once for every class that comes. */
static int known(Known *k, uint64_t object) {
    uint8_t o[O_N];
    if (!mem_read(object, o, sizeof o)) return 0;
    uint64_t cls = g64(o + O_CLASS);
    if (cls && cls == k->cls) return k->good;
    char name[NAME_N];
    k->cls = 0, k->good = 0; /* the places found before are gone as soon as the search begins */
    if (!class_of(object, &cls, name)) return 0;
    int missing = fields_find(cls, k->f, k->n, breathe);
    if (missing < 0) return 0; /* read again next time */
    k->cls = cls, k->good = !missing;
    plat_log("%s: class %s, %s", k->what, name, missing ? "fields are missing:" : "all fields found");
    for (int i = 0; i < k->n; i++) plat_log("  %s: %s%x", k->f[i].name, k->f[i].at < 0 ? "missing " : "+", k->f[i].at < 0 ? 0 : (unsigned)k->f[i].at);
    return k->good;
}

/* "/LS102_StoneHill/Maps/" is 102. The name after it differs between the builds of the game, the number does not. */
static int level_id(const char *path) {
    int id = 0;
    if (strncmp(path, "/LS", 3)) return 0;
    for (int i = 3; i < 6; i++) { if (path[i] < '0' || path[i] > '9') return 0; id = id * 10 + path[i] - '0'; }
    return id > 100 && id < 400 && path[6] == '_' ? id : 0;
}

/* ------------------------------------------------------------------ the save */
static int place_id;                         /* the level that is played, 0: none */
/* Called between the reads of the save. Rests in proportion to the work, and sees meanwhile whether the player went somewhere
 * else. 0: that is so, or nobody listens any more: what was being read is of no use. */
static uint64_t the_state;                   /* the game's state object while the save is read */
static uint32_t work_from;
static int moved;
static int ease(void) {
    uint32_t work = plat_ms() - work_from;
    if (moved || work < WORK_MS) return !moved;
    for (uint32_t left = work * REST; left && !moved;) {
        uint32_t part = left < 100 ? left : 100;
        plat_sleep(part), left -= part;
        if (plat_quit() || !breathe()) moved = 1;
    }
    uint8_t s, b[8];
    char path[NAME_N];
    if (!mem_read(the_state + (uint32_t)in_state[A_STATE].at, &s, 1) || !mem_read(the_state + (uint32_t)in_state[A_LEVEL].at, b, 8) || s == G_MENU ||
        s == G_LOAD_DIRECT || s == G_LOAD_PORTAL || s == G_UNLOAD || !name_of(g32(b), path) || level_id(path) != place_id) moved = 1;
    work_from = plat_ms();
    return !moved;
}
typedef struct { int id, good, gems, dragons, eggs, orbs, talismans, prizes; } Level;
#define LEVELS_MOST 48
#define FOUND_MOST 8
static Level level[LEVELS_MOST];
static int nlevels, all_read;                /* all_read: every level of this save was read once */
static char found[FOUND_MOST][24];           /* names of the dragons here: the freed ones, or who came out of the eggs */
static int nfound;
static float best;                           /* seconds; 0: none */
static int section = -1;                     /* game * 3 + slot, or -1 */
static int left_id;                          /* the one before it, to be read once more */
static int turn;                             /* which other level is next */
static int lives = -1, points = -1;

/* Which save the numbers are of. "reading" goes out before anything of another save or game can, so that the page never
 * shows the old numbers as the new save's. */
enum { READING, UNKNOWN, KNOWN };
static void tell_save(int game, int state) {
    static const char *const words[] = { "reading", "unknown", "known" };
    Buf b = begin();
    put(&b, "\"game\":%d,\"state\":\"%s\"", game, words[state]);
    if (state == KNOWN) {
        put(&b, ",\"slot\":%d", section % SLOTS + 1);
        if (lives >= 0) put(&b, ",\"lives\":%d", lives);
        if (points >= 0 && points <= 50) put(&b, ",\"skillPoints\":%d", points);
    }
    set(SAVE_T, &b);
}
static void save_forget(int game) {
    nlevels = all_read = nfound = turn = left_id = 0, best = 0, section = lives = points = -1;
    forget(LEVELS), forget(HERE);
    tell_save(game, READING);
}
static Level *level_of(int id) {
    for (int i = 0; i < nlevels; i++) if (level[i].id == id) return &level[i];
    if (nlevels == LEVELS_MOST) return NULL;
    level[nlevels] = (Level){ .id = id };
    return &level[nlevels++];
}
static int worth(uint32_t kind) {
    switch (kind) {
    case RED: case S2_RED: return 1;
    case GREEN: case S2_GREEN: return 2;
    case BLUE: case S2_PURPLE: return 5;
    case YELLOW: case S2_YELLOW: return 10;
    case PURPLE: case S2_MAGENTA: return 25;
    }
    return 0;
}
/* The number of the first parameter of an item, and its text when `text` is given. */
static int param(const uint8_t *item, float *value, char *text, uint32_t n) {
    uint64_t p;
    uint32_t k;
    uint8_t b[PARAM_N];
    if (!list_at(item + ITEM_PARAMS, &p, &k, 256) || !k || !mem_read(p, b, sizeof b)) return 0;
    uint32_t raw = g32(b + PARAM_VALUE);
    memcpy(value, &raw, 4);
    return isfinite(*value) && (!text || text_at(b, text, n));
}

typedef struct { Level sum; char names[FOUND_MOST][24]; int nnames; float best; int lives, points; } Read;
/* What was collected in one level (or "Global"), from its place in the map. 0: it could not be read, or the game was
 * changing it meanwhile. */
static int read_level(uint64_t at, int with_names, Read *out) {
    uint8_t head[LEVEL_N], after[LEVEL_N];
    uint32_t n;
    memset(out, 0, sizeof *out), out->lives = out->points = -1;
    if (!mem_read(at, head, sizeof head)) return 0;
    uint8_t *gems = map_read(head + LEVEL_GEMS, GEM_N, 64, &n);
    if (!gems && n) return 0;
    for (uint32_t i = 0; i < n; i++) {
        uint32_t count = g32(gems + GEM_N * i + GEM_COUNT);
        if (count > 5000) { free(gems); return 0; }
        out->sum.gems += worth(gems[GEM_N * i]) * (int)count;
    }
    free(gems);
    uint8_t *objects = map_read(head + LEVEL_OBJECTS, OBJECT_N, 4000, &n);
    if (!objects && n) return 0;
    int good = 1;
    for (uint32_t i = 0; good && i < n; i++) {
        uint64_t p;
        uint32_t k;
        uint8_t items[ITEM_N * 64];
        if (!(i & 7) && !ease()) good = 0;
        good = good && list_at(objects + OBJECT_N * i + OBJECT_ITEMS, &p, &k, 64) && (!k || mem_read(p, items, k * ITEM_N));
        for (uint32_t j = 0; good && j < k; j++) {
            const uint8_t *t = items + ITEM_N * j;
            float v = 0;
            char who[24] = "";
            if (t[0] == SKILL_POINT) { out->points = (int)g32(t + ITEM_PARAMS + 8); continue; } /* one parameter for each; never "collected" */
            if (!t[1]) continue;
            switch (t[0]) {
            case DRAGON: out->sum.dragons++; break;
            case EGG: case S3_EGG: case S3_BONUS_EGG: out->sum.eggs++; break;
            case ORB: out->sum.orbs++; break;
            case TALISMAN: out->sum.talismans++; break;
            case S1_PRIZE: case S2_PRIZE: out->sum.prizes++; break;
            case FLIGHT_RESULT: if (param(t, &v, who, sizeof who) && !strcmp(who, "best time") && v > 0 && v < 3600) out->best = v; break;
            case LIFE: if (param(t, &v, NULL, 0) && v >= 0 && v < 1000) out->lives = (int)v; break;
            }
            if (with_names && (t[0] == DRAGON || t[0] == S3_EGG || t[0] == S3_BONUS_EGG) && out->nnames < FOUND_MOST &&
                param(t, &v, who, sizeof who) && who[0] && !strchr(who, '?'))
                strcpy(out->names[out->nnames++], who);
        }
    }
    free(objects);
    return good && mem_read(at, after, sizeof after) && !memcmp(head, after, sizeof head);
}
/* No level holds more; what does is not what we think it is. */
static int sane(const Level *l) { return l->gems <= 6000 && l->dragons <= 10 && l->eggs <= 10 && l->orbs <= 10 && l->talismans <= 2 && l->prizes <= 10; }

static void tell_levels(void) {
    Buf b = begin();
    put(&b, "\"game\":%d,%s\"list\":[", section / SLOTS + 1, all_read ? "" : "\"partial\":true,");
    for (int n = 0, last = 0;;) { /* by their numbers, in whatever order they were read */
        const Level *l = NULL;
        for (int i = 0; i < nlevels; i++) if (level[i].good && level[i].id > last && (!l || level[i].id < l->id)) l = &level[i];
        if (!l) break;
        last = l->id;
        put(&b, "%s{\"id\":%d,\"gems\":%d", n++ ? "," : "", l->id, l->gems);
        if (l->dragons) put(&b, ",\"dragons\":%d", l->dragons);
        if (l->eggs) put(&b, ",\"eggs\":%d", l->eggs);
        if (l->orbs) put(&b, ",\"orbs\":%d", l->orbs);
        if (l->talismans) put(&b, ",\"talismans\":%d", l->talismans);
        if (l->prizes) put(&b, ",\"prizes\":%d", l->prizes);
        put(&b, "}");
    }
    put(&b, "]");
    set(LEVELS, &b);
}
static void tell_here(void) {
    Buf b = begin();
    put(&b, "\"id\":%d,\"names\":[", place_id);
    for (int i = 0; i < nfound; i++) { if (i) put(&b, ","); put_text(&b, found[i]); }
    put(&b, "]");
    if (best > 0) put(&b, ",\"best\":%.2f", (double)best);
    set(HERE, &b);
}

/* slot.index and game.index, which the game keeps beside the saves; -1 for what is not there. */
static int float_at(const uint8_t *b) {
    float v;
    uint32_t raw = g32(b + FLOAT_VALUE);
    memcpy(&v, &raw, 4);
    return v >= 0 && v < 10 ? (int)(v + 0.5f) : -1;
}
static int which_save(uint64_t save, int *slot, int *game) {
    uint8_t head[MAP_N];
    uint32_t n;
    *slot = *game = -1;
    if (!mem_read(save + (uint32_t)in_save[A_FLOATS].at, head, sizeof head)) return 0;
    uint8_t *e = map_read(head, FLOAT_N, 4096, &n);
    if (!e) return !n;
    /* The texts are read each time: an address remembered from before may hold another one now. Few are as long as ours. */
    int good = 1;
    for (uint32_t i = 0; good && i < n; i++) {
        const uint8_t *f = e + FLOAT_N * i;
        char key[32];
        uint32_t length = g32(f + 8);
        if (length != sizeof K_SLOT && length != sizeof K_GAME) continue;
        if (!(good = text_at(f, key, sizeof key))) break;
        if (!strcmp(key, K_SLOT)) *slot = float_at(f);
        if (!strcmp(key, K_GAME)) *game = float_at(f);
    }
    free(e);
    return good;
}

/* A level that is gone from the save: another save is in this slot now */
static void levels_gone(const int *id, int n) {
    int k = 0;
    for (int i = 0; i < nlevels; i++) {
        int there = level[i].id == place_id;
        for (int j = 0; j < n && !there; j++) there = id[j] == level[i].id;
        if (there) level[k++] = level[i];
    }
    nlevels = k;
}

static uint32_t unread; /* looks in a row that the save could not be read */

/* Reads one level and keeps it if it is sane. */
static int take(uint64_t at, int id) {
    static int told;
    Read r;
    if (!read_level(at, id == place_id, &r)) return 0;
    if (!sane(&r.sum)) {
        if (told++ < 20) plat_log("level %d: odd counts: gems %d, dragons %d, eggs %d, orbs %d, talismans %d, prizes %d", id, r.sum.gems, r.sum.dragons, r.sum.eggs, r.sum.orbs, r.sum.talismans, r.sum.prizes);
        return 0;
    }
    Level *l = level_of(id);
    if (!l) return 0;
    r.sum.id = id, r.sum.good = 1, *l = r.sum;
    if (id == place_id) nfound = r.nnames, best = r.best, memcpy(found, r.names, sizeof found);
    return 1;
}

static int look_save(uint64_t state) {
    uint64_t saver, save, sections, e;
    uint32_t n, slots_used = 0, used[SECTIONS] = { 0 };
    uint8_t head[16], all[SECTIONS * SECTION_N];
    int slot, game, here = place_id / 100 - 1, now = -1;
    if (!read_ptr(state + (uint32_t)in_state[A_SAVER].at, &saver) || !known(&of_saver, saver)) return 0;
    if (!read_ptr(saver + (uint32_t)in_saver[0].at, &save) || !known(&of_save, save)) return 0;
    if (!mem_read(save + (uint32_t)in_save[A_SECTIONS].at, head, 16) || !list_at(head, &sections, &n, 64)) return 0;
    if (n != SECTIONS) {
        if (step[SAVE_S] != 2) plat_log("save: %u sections instead of %d", n, SECTIONS);
        step_to(SAVE_S, 2, "the save is not laid out as expected");
        return 1;
    }
    if (!mem_read(sections, all, sizeof all) || !which_save(save, &slot, &game)) return 0;
    for (int i = 0; i < SECTIONS; i++) used[i] = g32(all + SECTION_N * i + 8);
    for (int i = 0; i < SLOTS; i++) if (used[here * SLOTS + i]) slots_used++, now = here * SLOTS + i;
    if (slot >= 0 && slot < SLOTS && game == here) now = here * SLOTS + slot;
    else if (slots_used != 1) now = -1; /* the game does not say, and more than one could be meant */
    static int unsure; /* the game of which "unknown" was said last */
    if (now < 0 && section < 0 && unsure == here + 1) return 1;
    unsure = now < 0 ? here + 1 : 0;
    if (now != section || now < 0) {
        static int told = -2, told_slot = -2, told_game = -2;
        if (now != told || slot != told_slot || game != told_game) {
            told = now, told_slot = slot, told_game = game;
            plat_log("save: slot.index %d, game.index %d, level %d; levels in the nine: %u %u %u | %u %u %u | %u %u %u; reading %d", slot, game, place_id,
                     used[0], used[1], used[2], used[3], used[4], used[5], used[6], used[7], used[8], now);
        }
        save_forget(here + 1);
        section = now;
    }
    if (now < 0) { tell_save(here + 1, UNKNOWN); return 1; }

    const uint8_t *map = all + SECTION_N * now;
    uint8_t *levels = map_read(map, LEVEL_N, LEVELS_MOST + 16, &n);
    if (!levels && n) return 0;
    /* map_read closes the gaps, but a level is read at its own place again: so the gaps are counted here */
    uint64_t at[LEVELS_MOST + 16];
    int id[LEVELS_MOST + 16], count = 0, good = 1, global = -1;
    uint32_t k = 0, places = g32(map + 8);
    uint64_t data = g64(map), more = g64(map + MAP_MORE);
    uint8_t bits[16];
    memcpy(bits, map + MAP_BITS, 16);
    if (more && !mem_read(more, bits, sizeof bits)) good = 0;
    for (uint32_t i = 0; good && levels && i < places && k < n; i++) {
        char path[48];
        if (!(bits[i / 8] >> (i % 8) & 1)) continue;
        e = data + LEVEL_N * (uint64_t)i;
        if (!text_at(levels + LEVEL_N * k++, path, sizeof path)) { good = 0; break; }
        if (!strcmp(path, "Global")) global = count, id[count] = 0, at[count++] = e;
        else if ((id[count] = level_id(path)) / 100 == here + 1) at[count++] = e;
    }
    free(levels);
    if (!good) return 0;
    levels_gone(id, count);

    int seen_here = 0, others = 0, failed = 0;
    for (int i = 0; i < count; i++) if (!all_read && id[i] == place_id && i != global) { /* this one first: it is what the page opens with */
        Level *l = level_of(id[i]);
        if (!(l && l->good) && take(at[i], id[i])) tell_levels(), tell_here(), tell_save(here + 1, KNOWN);
    }
    for (int i = 0; i < count; i++) {
        if (!ease()) return 0;
        if (i == global) {
            Read r;
            if (read_level(at[i], 0, &r)) lives = r.lives, points = r.points; else failed++;
        } else if (id[i] == place_id) seen_here = 1, failed += !take(at[i], id[i]);
        else {
            others++;
            Level *l = all_read ? NULL : level_of(id[i]);
            if ((!all_read && !(l && l->good)) || id[i] == left_id) {
                if (take(at[i], id[i])) { if (id[i] == left_id) left_id = 0; } else if (!all_read) failed++;
            }
        }
    }
    static uint32_t other_at;
    if (all_read && others && plat_ms() - other_at >= OTHER_MS) { /* one of the others, in turn */
        other_at = plat_ms();
        int next = turn++ % others;
        for (int i = 0; i < count; i++) if (i != global && id[i] != place_id && !next--) { take(at[i], id[i]); break; }
    }
    if (!seen_here) { /* entered for the first time: nothing was collected yet */
        Level *l = level_of(place_id);
        if (l) *l = (Level){ .id = place_id, .good = 1 };
        nfound = 0, best = 0;
    }
    if (failed || moved) return 0;
    if (!all_read) {
        all_read = 1;
        int gems = 0;
        for (int i = 0; i < nlevels; i++) gems += level[i].gems;
        plat_log("save: game %d, slot %d, %d levels, %d gems, %d lives, %d skill points", here + 1, now % SLOTS + 1, nlevels, gems, lives, points);
    }
    step_to(SAVE_S, 1, NULL);
    tell_levels(), tell_here(), tell_save(here + 1, KNOWN);
    return 1;
}

/* ------------------------------------------------------------------ one look */
static void no_place(void) {
    Buf b = begin();
    put(&b, "\"active\":false");
    set(PLACE, &b);
    save_forget(place_id ? place_id / 100 : 1);
    place_id = 0;
}
/* No level can be told. For a moment that is usual; then the last one is over. */
static int nowhere(uint32_t now, uint32_t *since) {
    if (!*since) *since = now ? now : 1;
    if (place_id && now - *since >= NOWHERE_MS) no_place(), status("loading");
    return 1;
}
/* 0: the game could not be read */
static int look(void) {
    static uint32_t save_at, lost;
    static uint64_t odd_class;
    static int odd_state;
    uint64_t world, state;
    uint8_t s, b[8];
    uint32_t now = plat_ms();
    if (!mem_read(base + WORLD_AT, b, 8)) return 0;
    world = g64(b);
    if (!world) return nowhere(now, &lost); /* between two worlds */
    if (!is_pointer(world) || !known(&of_world, world)) return 0;
    if (!mem_read(world + (uint32_t)in_world[0].at, b, 8)) return 0;
    state = g64(b);
    if (!state) return nowhere(now, &lost);
    if (!is_pointer(state)) return 0;
    if (!known(&of_state, state)) {
        if (of_state.cls && of_state.cls != odd_class) odd_class = of_state.cls, plat_log("game: no Spyro in this one yet");
        return of_state.cls ? nowhere(now, &lost) : 0; /* the first screens may run without the game's own state */
    }
    if (!mem_read(state + (uint32_t)in_state[A_STATE].at, &s, 1) || !mem_read(state + (uint32_t)in_state[A_LEVEL].at, b, 8)) return 0;
    step_to(GAME_S, 1, NULL);
    if (s == G_MENU || s == G_LOAD_DIRECT || s == G_LOAD_PORTAL || s == G_UNLOAD) lost = 0;
    if (s >= G_STATES) {
        if (!odd_state++) plat_log("game: state %u is not known", s);
        return 1;
    }
    if (s == G_MENU) { if (place_id || strcmp(where, "menu")) no_place(); status("menu"); return 1; }
    if (s == G_LOAD_DIRECT || s == G_LOAD_PORTAL || s == G_UNLOAD) { status("loading"); return 1; }
    char path[NAME_N];
    if (!name_of(g32(b), path)) return 0;
    int id = level_id(path);
    if (!id) {
        static char told[NAME_N];
        if (strcmp(told, path)) strcpy(told, path), plat_log("game: no level in \"%s\"", path);
        return nowhere(now, &lost);
    }
    lost = 0;
    if (id != place_id) {
        plat_log("level: %s", path);
        if (place_id / 100 != id / 100) save_forget(id / 100);
        left_id = place_id, place_id = id, nfound = 0, best = 0, unread = 0;
        forget(HERE);
        Buf p = begin();
        put(&p, "\"active\":true,\"id\":%d", id);
        set(PLACE, &p);
        save_at = now - SAVE_MS;
    }
    status("playing");
    if (now - save_at >= SAVE_MS) {
        the_state = state, work_from = plat_ms(), moved = 0;
        int good = look_save(state);
        save_at = plat_ms();
        if (moved) return 1;
        if (good) unread = 0;
        else if (++unread == 30) step_to(SAVE_S, 2, "the save could not be read"), plat_log("save: unread for %u looks", unread);
    }
    return 1;
}

/* ------------------------------------------------------------------ finding the game */
static void hello(uint32_t stamp) {
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\"");
    if (stamp) put(&b, ",\"game\":\"Steam, %08x\"", stamp);
    set(HELLO, &b);
}
static void new_session(void) {
    no_place();
    of_world.cls = of_state.cls = of_saver.cls = of_save.cls = 0;
    names_forget();
    unread = 0;
    session_new();
    hello(0);
    steps_clear();
    where = "";
    status("starting");
}
static void stop(const char *why) {
    plat_log("stopped reading: %s", why);
    no_place();
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps();
    status("stopped");
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    uint32_t pid = 0, seen = 0, next = plat_ms(), stamp, size;
    int live = 0, over = 0, tries = 0, searches = 0, fails = 0, was = 0;
    (void)game_dir, (void)own_dir, (void)again;
    new_session();
    if (link_token_missing()) plat_log("link: DroidDeck gave no token; is the companion turned on for this game?");
    while (!plat_quit()) {
        int link = link_poll();
        uint32_t now = plat_ms();
        if (link == 2) fresh = 1; /* before breathe() can send anything: hello comes first */
        if (!link) { /* nobody is looking: the game is left alone */
            was = 0;
            plat_sleep(250);
            continue;
        }
        if (!was) slow_from_now();
        was = 1;
        if (live && !plat_alive()) {
            plat_log("game: closed");
            plat_close();
            live = over = 0, pid = 0;
            new_session();
        }
        if (!live && (int32_t)(now - next) >= 0) {
            next = now + 1000;
            uint32_t p = plat_find(GAME_EXE);
            if (p != pid) {
                if (pid) new_session();
                pid = p, seen = now, tries = searches = fails = over = 0;
                if (p) plat_log("game: it is running");
            }
            if (pid && !over && now - seen >= SETTLE_MS) {
                base = plat_module(pid, GAME_EXE);
                if (!base || !plat_open(pid)) {
                    if (++tries >= 5) over = 1, step_to(ATTACHED, 2, "the game could not be opened for reading"), stop("the game could not be opened for reading");
                } else if (!mem_program(base, &stamp, &size)) {
                    plat_close();
                    if (++tries >= 5) over = 1, step_to(ATTACHED, 2, "the game could not be read"), stop("the game could not be read");
                } else {
                    live = 1, next = now;
                    step_to(ATTACHED, 1, NULL);
                    if (size != EXE_SIZE) {
                        char why[80];
                        snprintf(why, sizeof why, "made for " BUILD_NAME "; this one is %08x, %x bytes", stamp, size);
                        over = 1;
                        step_to(BUILD, 2, why);
                        status("unsupported");
                    } else step_to(BUILD, 1, NULL), hello(stamp);
                    slow_from_now();
                }
            }
        } else if (live && !over && (int32_t)(now - next) >= 0) {
            if (!step[NAMES]) {
                if (names_find(base, WORLD_AT, breathe)) step_to(NAMES, 1, NULL);
                else if (breathe() && ++searches >= NAME_TRIES && plat_alive()) over = 1, step_to(NAMES, 2, "the game's table of names was not found"), stop("the game's table of names was not found");
                next = plat_ms() + (step[NAMES] ? TICK_MS : AGAIN_MS);
            } else {
                next = now + TICK_MS;
                if (look()) fails = 0;
                else if (++fails >= 60 && plat_alive()) over = 1, step_to(GAME_S, 2, "the game's state was not found"), stop("the game's memory could not be read");
            }
            const char *why = over ? NULL : too_slow_look();
            if (why) over = 1, stop(why);
        }
        if (rate_look(30000)) steps();
        flush(fresh), fresh = 0;
        plat_sleep(50);
    }
    plat_close();
}
