/* Reads FINAL FANTASY XII THE ZODIAC AGE from outside and tells the page about it. Never writes to it; what is corrected before the game starts is in start.c.
 *
 * Where the game keeps things, and what they mean, was found by Cybranfox: ThorCompanion-core.lua of the FFXII Thor
 * Companion (MIT), see NOTICES.md. That code runs inside the game and reads value by value, everything twice. This
 * copies a few large blocks from another process, because every read is a call into the system, and looks only at the
 * copies; what seldom changes is told once two looks in a row agree. */
#include "core.h"
#include "fixes.h"
#include "vbf.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

#define EXPORTER "0.1.0"
#define GAME "FFXII_TZA.exe"
#ifndef SETTLE_MS
#define SETTLE_MS 10000u     /* the game's start is left alone */
#endif
#define LOOK_MS 500u
#ifndef SLOW_LOOK_MS
#define SLOW_LOOK_MS 2000u   /* for what seldom changes */
#endif
#ifndef TABLE_MS
#define TABLE_MS 10000u      /* for the table of licences */
#endif
#ifndef AWAY_MS
#define AWAY_MS 2000u        /* a link gone for less is the same visit */
#endif
#define ENTER_MS 1000u       /* after a change of area the game's own map still has the last one's tiles */

enum { HELLO, STEPS, SCENE, ART, /* from here on: about one save, forgotten with it */ HERE, STORY, PARTY, TARGET, GROUND, FRESH, GAMBIT, BUILDS, LICENCES, QUESTS, NTOPICS };
enum { ATTACHED, BUILD, SAVED, POSITION, EXPLORED, NSTEPS };

const Helper *helper(void) {
    static const char *const watch[] = { GAME, NULL };
    static const char *const topics[] = { "hello", "steps", "scene", "art", "here", "story", "party", "target", "seen", "fresh", "gambits", "build", "licences", "quests", NULL };
    static const char *const names[] = { "attached", "build", "save", "position", "explored", NULL };
    static const Helper h = {
        .title = "Final Fantasy XII", .version = EXPORTER, .starter = GAME, .game = GAME, .watch = watch,
        .linger_ms = 5000, .log = "FF12DS.log", .port = 27499,
        .topics = topics, .steps = names, .steps_topic = STEPS, .calls = 100, .bytes = 500000, .top = TOP_64,
    };
    return &h;
}

/* ------------------------------------------------------------------ the copies */
static uint64_t base;
uint64_t at(uint32_t address) { return base + (address - IMAGE_BASE); }

static uint8_t save[SAVE_N], globals[GLOBALS_N], navi[NAVI_N], handles[HANDLES_N];
#define S(offset) (save + (offset))
#define G(address) (globals + ((address) - GLOBALS))
#define N(address) (navi + ((address) - NAVI))
#define H(address) (handles + ((address) - HANDLES))

static float gf(const uint8_t *p) { float f; uint32_t v = g32(p); memcpy(&f, &v, 4); return f; }
static void put_hex(Buf *b, const uint8_t *p, int n) { put(b, "\""); for (int i = 0; i < n; i++) put(b, "%02x", p[i]); put(b, "\""); }

/* Tells a topic only once two looks in a row gave the same. */
static uint64_t last_look[NTOPICS];
static void set_settled(int t, const Buf *b) {
    uint64_t h = 1469598103934665603ull;
    for (size_t i = 0; i < b->n; i++) h = (h ^ (uint8_t)b->p[i]) * 1099511628211ull;
    if (h == last_look[t]) set(t, b);
    last_look[t] = h;
}

/* ------------------------------------------------------------------ where the game is */
static const char *where = "waiting";
static int32_t map = -1;
static uint32_t entered; /* since when the game's own map has been that of this area */

static void scene(const char *now) {
    if (strcmp(now, where)) plat_log("scene: %s", now);
    where = now;
    Buf b = begin();
    put(&b, "\"at\":\"%s\"", now);
    set(SCENE, &b);
}
static void forget_save(void) {
    for (int t = HERE; t < NTOPICS; t++) forget(t);
    memset(last_look, 0, sizeof last_look);
    map = -1;
    target_forget();
}

/* the area's place in the record of explored ground, -1 for none; asked once an area */
static int slot_of(int32_t of) {
    static int32_t known = -1;
    static uint64_t from;
    static int slot;
    uint8_t p[8], h[8], r[4];
    if (of == known && from == base) return slot;
    if (!mem_read(at(NAV_PTR), p, 8) || !g64(p) || !mem_read(g64(p), h, 8) || memcmp(h, "NAV", 3)) return -1;
    slot = -1;
    if ((uint32_t)of < g32(h + 4)) {
        if (!mem_read(g64(p) + 8 + 3ull * (uint32_t)of, r, 3)) return -1;
        uint32_t v = g16(r) & 0xFFF;
        if (v < SLOTS) slot = (int)v;
    }
    known = of, from = base;
    plat_log("map: area %d, slot %d", of, slot);
    return slot;
}

/* The game's own map of this area is loaded; until then its numbers may be the last area's. */
static int navi_ours(uint32_t bound) { return g32(N(NAVI_ON)) & 1 && bound == (uint32_t)map; }

static void here(uint32_t bound) {
    float x = gf(N(NAVI_PLACE)), z = gf(N(NAVI_PLACE) + 8), w = gf(N(NAVI_PLACE) + 12), ox = gf(N(NAVI_ORIGIN)), oz = gf(N(NAVI_ORIGIN) + 4);
    int slot = slot_of(map);
    Buf b = begin();
    put(&b, "\"map\":%d", map);
    if (slot >= 0) put(&b, ",\"slot\":%d", slot);
    if (navi_ours(bound) && w == 1.0f && isfinite(x) && isfinite(z) && isfinite(ox) && isfinite(oz) && fabsf(x) < 1e6f && fabsf(z) < 1e6f && fabsf(ox) < 1e6f && fabsf(oz) < 1e6f) {
        put(&b, ",\"x\":%.1f,\"z\":%.1f,\"ox\":%.3f,\"oz\":%.3f", x, z, ox, oz);
        step_to(POSITION, 1, NULL);
    }
    set(HERE, &b);
}

/* explored since entering: the game keeps it beside its own map until you leave */
static void fresh(uint32_t bound) {
    const uint8_t *d = N(NAVI_SHAPE);
    uint32_t w = g16(d + 8), h = g16(d + 10), cols = g16(d + 12), rows = g16(d + 14), stride = g16(d + 16);
    int all = 1;
    if (!navi_ours(bound) || g64(d) != at(NAVI_TILES) || !w || !h || w & 63 || h & 63 || cols != w / 64 || rows != h / 64 || stride != cols >> 3 || !stride || rows * stride > 32) {
        entered = plat_ms(); /* the wait starts once it is in order */
        return;
    }
    if (plat_ms() - entered < ENTER_MS) return;
    for (int i = 0; i < 32; i++) all &= N(NAVI_TILES)[i] == 0xFF;
    if (all) return; /* also what it holds before it is filled */
    /* Ground is only ever added, so what two looks in a row have is explored, also while more is found with every step. */
    static uint8_t before[32], both[32];
    static uint32_t had;
    for (int i = 0; i < 32; i++) both[i] = before[i] & N(NAVI_TILES)[i];
    memcpy(before, N(NAVI_TILES), 32);
    int first = had != entered;
    had = entered;
    if (first) return;
    Buf b = begin();
    put(&b, "\"map\":%d,\"width\":%u,\"height\":%u,\"tiles\":", map, w, h), put_hex(&b, both, 32);
    set(FRESH, &b);
}

static void seen(void) {
    static uint8_t t[SLOTS * 32];
    uint8_t p[8];
    int n = 0;
    if (!mem_read(at(SEEN_PTR), p, 8) || g64(p) != at(SEEN) || !mem_read(at(SEEN) + SEEN_TABLE, t, sizeof t)) return;
    Buf b = begin();
    put(&b, "\"areas\":[");
    for (uint32_t s = 0; s < SLOTS; s++) {
        int any = 0;
        for (int i = 0; i < 32; i++) any |= t[s * 32 + i];
        if (any) put(&b, "%s[%u,", n++ ? "," : "", s), put_hex(&b, t + s * 32, 32), put(&b, "]");
    }
    put(&b, "]");
    set_settled(GROUND, &b);
    step_to(EXPLORED, 1, NULL);
}

static void story(void) {
    uint8_t v[2];
    Buf b = begin();
    put(&b, "\"flags\":"), put_hex(&b, G(FLAGS), 64);
    if (*H(STORY_ON) & 1) {
        uint64_t s = g64(H(SCENARIO_PTR)), e = g64(H(EXIT_PTR));
        if (s && mem_read(s, v, 2)) put(&b, ",\"scenario\":%u", g16(v));
        if (e && mem_read(e + 0x7E, v, 2)) put(&b, ",\"exit\":%d", (int16_t)g16(v));
    }
    set_settled(STORY, &b);
}

/* ------------------------------------------------------------------ the party */
static const uint8_t *person(uint32_t id) { return S(MEMBERS) + id * MEMBER_N; }

int health(const uint8_t *r, uint32_t *hp, uint32_t *max) {
    int32_t now = (int32_t)g32(r + M_HP), most = (int32_t)g32(r + M_MAX_HP);
    uint32_t is = g32(r + M_STATUS) | g32(r + M_STATUS2);
    if (now < 0 || most <= 0 || most > 0x3FFFFFFF) return 0;
    if (is & 1u << 16) most = now > 1 ? now : 1;       /* Disease: no more than there is now */
    else if (is & 1u << 28) most *= 2;                 /* Bubble */
    if (now > most) return 0;
    *hp = (uint32_t)now, *max = (uint32_t)most;
    return 1;
}

static void member(Buf *b, uint32_t id, int field, int leader, int *n) {
    const uint8_t *r = person(id);
    uint32_t hp, max, mp = g16(r + M_MP), mmp = (r[M_NO_MP] | r[M_NO_MP + 0x10]) & 0x80 ? 0 : g16(r + M_MAX_MP);
    put(b, "%s{\"id\":%u,\"field\":%s", (*n)++ ? "," : "", id, field ? "true" : "false");
    if (leader) put(b, ",\"leader\":true");
    if (r[M_LEVEL] >= 1 && r[M_LEVEL] <= 99) put(b, ",\"level\":%u", r[M_LEVEL]);
    if (health(r, &hp, &max)) put(b, ",\"hp\":%u,\"maxHp\":%u", hp, max);
    if (mmp <= 9999 && mp <= mmp) put(b, ",\"mp\":%u,\"maxMp\":%u", mp, mmp);
    put(b, ",\"status\":%u}", g32(r + M_STATUS) | g32(r + M_STATUS2));
}

static int joined(uint32_t id) { return person(id)[M_JOINED] >> 3 & 1; }

static int party(Fighter *f) {
    uint32_t on = 0;
    int nf = 0, n = 0;
    Buf b = begin();
    put(&b, "\"members\":[");
    for (int i = 0; i < 4; i++) {
        uint32_t id = S(PARTY_SLOTS)[2 * i];
        if (id > 0x27 || (id < 32 && on >> id & 1)) continue;
        if (id < 32) on |= 1u << id;
        f[nf].id = id, f[nf].leader = id == *S(LEADER);
        member(&b, id, 1, f[nf].leader, &n);
        nf++;
    }
    for (uint32_t id = 0; id < 6; id++) if (!(on >> id & 1) && joined(id)) member(&b, id, 0, 0, &n);
    put(&b, "]");
    if (nf) set(PARTY, &b), step_to(SAVED, 1, NULL);
    return nf;
}

static void gambits(void) {
    Buf b = begin();
    put(&b, "\"members\":[");
    for (uint32_t id = 0; id < 6; id++) {
        const uint8_t *g = S(GAMBITS) + id * GAMBITS_N;
        uint32_t active = g32(S(GAMBIT_ACTIVE) + 4 * id);
        put(&b, "%s{\"id\":%u", id ? "," : "", id);
        if (active < 3) put(&b, ",\"active\":%u", active);
        put(&b, ",\"sets\":[");
        for (int k = 0; k < 3; k++) {
            const uint8_t *s = g + k * GAMBIT_SET;
            int n = 0;
            put(&b, "%s{\"lines\":[", k ? "," : "");
            for (int i = 0; i < 12; i++) {
                uint32_t when = g16(s + 4 * i), act = g16(s + 4 * i + 2);
                if (when == 0xFFFF && act == 0xFFFF) continue;
                put(&b, "%s{\"slot\":%d,\"on\":%s,\"when\":%u,\"act\":%u}", n++ ? "," : "", i, g16(s + 0x30) >> i & 1 ? "true" : "false", when, act);
            }
            put(&b, "]}");
        }
        put(&b, "]}");
    }
    put(&b, "]");
    set_settled(GAMBIT, &b);
}

static void builds(void) {
    Buf b = begin();
    put(&b, "\"members\":[");
    for (uint32_t id = 0; id < 7; id++) { /* the seventh counts for what only one may have, as in the game */
        const uint8_t *r = person(id);
        int n = 0;
        put(&b, "%s{\"id\":%u,\"joined\":%s,\"jobs\":[", id ? "," : "", id, joined(id) ? "true" : "false");
        for (int j = 0; j < 2; j++) if (r[M_JOBS + j] < 12) put(&b, "%s%u", n++ ? "," : "", r[M_JOBS + j]);
        put(&b, "],\"lp\":%u,\"licences\":", g32(r + M_LP)), put_hex(&b, r + M_LICENCES, LICENCES_N);
        put(&b, ",\"gear\":[");
        for (int i = 0; i < 5; i++) {
            uint32_t g = g16(r + M_GEAR + 2 * i);
            if (g == 0xFFFF) put(&b, "%snull", i ? "," : "");
            else put(&b, "%s%u", i ? "," : "", g);
        }
        put(&b, "]}");
    }
    put(&b, "],\"items\":[");
    for (int i = 0; i < 64; i++) {
        uint32_t w = g16(S(ITEMS) + 2 * i), have = w & 0x3FF, spoken = w >> 10;
        put(&b, "%s%u", i ? "," : "", have > spoken ? have - spoken : 0);
    }
    put(&b, "],\"keys\":"), put_hex(&b, S(KEY_ITEMS), 8);
    set_settled(BUILDS, &b);
}

static void quests(void) {
    uint8_t listed[32];
    for (int i = 0; i < 32; i++) listed[i] = G(QUESTS_A)[i] | G(QUESTS_B)[i];
    Buf b = begin();
    put(&b, "\"listed\":"), put_hex(&b, listed, 32), put(&b, ",\"first\":%d,\"stages\":", QUEST_FIRST), put_hex(&b, G(QUEST_STAGES), 45);
    set_settled(QUESTS, &b);
}

/* What a licence costs and grants, from the table the game loaded, so that it is right with mods too. */
static void licences(void) {
    static uint8_t t[1024 * 64];
    uint8_t p[8], d[16], from[8];
    if (!mem_read(at(LICENCE_DESC), p, 8) || !g64(p) || !mem_read(g64(p), d, 16) || !mem_read(at(TABLES), from, 8)) return;
    uint32_t n = g16(d + 4), row = g16(d + 8);
    if (!n || n > 1024 || row < 24 || row > 64) return;
    uint64_t rows = (uint32_t)(g32(from) + g32(d + 12)); /* the game adds them in 32 bits, and has it all below 4 GB */
    if (rows < 0x10000 || !mem_read(rows, t, n * row)) return;
    Buf b = begin();
    put(&b, "\"nodes\":[");
    for (uint32_t i = 0; i < n; i++) {
        const uint8_t *r = t + i * row;
        put(&b, "%s[%u,%u,%u", i ? "," : "", r[4], r[5], r[6]);
        for (int k = 0; k < 8; k++) if (g16(r + 8 + 2 * k) != 0xFFFF) put(&b, ",%u", g16(r + 8 + 2 * k));
        put(&b, "]");
    }
    put(&b, "]");
    set_settled(LICENCES, &b);
}

/* ------------------------------------------------------------------ one look at the game */
static int fails, stopped;

static void stop(const char *why) {
    stopped = 1;
    plat_log("stopped reading: %s", why);
    forget_save();
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps();
    scene("stopped");
}

static void look(void) {
    static uint32_t slow, table;
    uint32_t now = plat_ms(), bound;
    uint8_t p[8];
    Fighter f[4];
    if (!mem_read(at(SAVE_PTR), p, 8) || !mem_read(at(SAVE), save, SAVE_N) || !mem_read(at(GLOBALS), globals, GLOBALS_N) ||
        !mem_read(at(NAVI), navi, NAVI_N) || !mem_u32(at(NAVI_MAP), &bound) || !mem_read(at(HANDLES), handles, HANDLES_N)) {
        if (++fails >= 3 && plat_alive()) step_to(SAVED, 2, "the game's memory could not be read"), stop("the game's memory could not be read");
        return;
    }
    fails = 0;
    int32_t area = (int32_t)g32(G(MAP_ID));
    if (g64(p) != at(SAVE) || g32(save) != SAVE_MAGIC || area == MAP_TITLE || area == 0) {
        if (strcmp(where, "title")) forget_save(), session_new(); /* another save may follow: the page starts from nothing */
        slow = table = 0;
        scene("title");
        return;
    }
    if (area < 0) { /* loading: what is shown stays, but the fight is over, and the map is another's until it is loaded */
        Buf b, none = begin();
        put(&none, "\"foes\":[]");
        set(TARGET, &none);
        b = begin();
        put(&b, "\"map\":0,\"width\":0,\"height\":0,\"tiles\":\"%064d\"", 0);
        set(FRESH, &b); /* a save may be loading in which this ground is not explored */
        entered = now;
        return;
    }
    if (area != map) {
        map = area, entered = now;
        forget(FRESH);
    }
    scene("field");
    here(bound), fresh(bound), story();
    int n = party(f);
    Buf b = begin();
    if (target_look(&b, f, n, handles)) set(TARGET, &b);
    gambits(), builds(), quests();
    if (!slow || now - slow >= SLOW_LOOK_MS) slow = now | 1, seen();
    if (!table || now - table >= (topic[LICENCES].body ? TABLE_MS : LOOK_MS)) table = now | 1, licences();
}

/* ------------------------------------------------------------------ finding the game */
static void new_session(void) {
    forget_save();
    session_new();
    fails = stopped = 0;
    steps_clear();
}

static void corrected(void) {
    uint8_t now[FIX_MAX];
    for (int i = 0; i < NFIXES; i++)
        plat_log("corrected at the start: %s: %s", fixes[i].what, mem_read(at(fixes[i].va), now, fixes[i].n) && is_fixed(&fixes[i], now) ? "yes" : "NO");
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    uint32_t pid = 0, first = 0, left = 0, find = plat_ms(), next = find;
    int live = 0, tries = 0, was = 0;
    (void)again;
    pieces_setup(game_dir, own_dir);
    new_session();
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\",\"build\":\"" BUILD_NAME "\"");
    set(HELLO, &b);
    if (link_token_missing()) plat_log("link: DroidDeck gave no token; is the companion turned on for this game?");
    while (!plat_quit()) {
        int link = link_poll();
        uint32_t now = plat_ms();
        if (!link) { /* nobody is looking: the game is left alone */
            if (was) left = now | 1;
            was = 0;
            plat_sleep(250);
            continue;
        }
        if (!was) {
            slow_from_now();
            if (left && now - left >= AWAY_MS) forget_save(), session_new(); /* another save may have been loaded unseen */
        }
        was = 1;
        if (live && !plat_alive()) plat_log("game: closed"), plat_close(), live = 0, pid = 0, new_session();
        if (!live && (int32_t)(now - find) >= 0) {
            find = now + 1000;
            uint32_t p = plat_find(GAME);
            if (p != pid) {
                if (pid) new_session();
                pid = p, first = now, tries = 0;
                if (p) plat_log("game: " GAME " is running");
            }
            if (!pid) scene("waiting");
            else if (step[ATTACHED] == 2) scene("stopped");
            else if (step[BUILD] == 2) scene("unsupported");
            else if (now - first < SETTLE_MS) scene("starting");
            else if (!(base = plat_module(pid, GAME)) || !plat_open(pid)) {
                if (++tries >= 3) step_to(ATTACHED, 2, "the game could not be opened for reading");
            } else {
                uint32_t stamp, size;
                if (!mem_program(base, &stamp, &size)) {
                    plat_close();
                    if (++tries >= 3) step_to(ATTACHED, 2, "the game's memory could not be read");
                } else {
                    step_to(ATTACHED, 1, NULL);
                    if (stamp == PE_TIMESTAMP) step_to(BUILD, 1, NULL), live = 1, next = now, corrected();
                    else step_to(BUILD, 2, "this version of the game is not known"), plat_close();
                }
            }
        }
        if (live && !stopped && (int32_t)(now - next) >= 0) {
            next = now + LOOK_MS;
            look();
            const char *why = stopped ? NULL : too_slow_look();
            if (why) stop(why);
        }
        if (live && !strcmp(where, "field")) vbf_start();
        b = begin(), vbf_body(&b), set(ART, &b);
        if (rate_look(10000)) steps();
        flush(link == 2);
        plat_sleep(50);
    }
    plat_close();
}
