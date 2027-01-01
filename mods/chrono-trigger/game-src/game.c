/* Reads Chrono Trigger from outside and tells the page what it read. It only ever reads: it copies blocks out of the
 * other process and looks at the copies. What the numbers mean is worked out on the page. The frame of this file (topics,
 * steps, the reading budget) is game-link/native. */
#include "core.h"
#include "addr.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define EXPORTER "0.1.4"
#ifndef SETTLE_MS
#define SETTLE_MS 10000u     /* the game's start is left alone */
#endif
#define FIELD_MS 500u
#define BATTLE_MS 250u
#ifndef UNKNOWN_MS
#define UNKNOWN_MS 3000u     /* a screen this file does not know: this long the last known one stays */
#endif
/* kept in every half second, so in every second twice this */

/* ------------------------------------------------------------------ text */


/* ------------------------------------------------------------------ reading */
static uint32_t base, dll;                  /* where the game and its libcocos2d.dll are */
static int ok(uint32_t va) { return va >= 0x10000u; }

#define rd mem_read
#define rd32 mem_u32

/* ------------------------------------------------------------------ topics */
enum { HELLO, STEPS, SCENE, ART, PARTY, PLACE, SAVED, BATTLE, NTOPICS }; /* from PARTY on: only with a game loaded */
/* ------------------------------------------------------------------ what worked so far */
enum { ATTACHED, BUILD, SAVE, SCREEN, FIGHT, NSTEPS };

const Helper *helper(void) {
    static const char *const watch[] = { "Chrono Trigger.exe", NULL };
    static const char *const topics[] = { "hello", "steps", "scene", "art", "party", "place", "save", "battle", NULL };
    static const char *const names[] = { "attached", "build", "save", "screen", "battle", NULL };
    static const Helper h = {
        .title = "Chrono Trigger", .version = EXPORTER, .starter = "Chrono Trigger.exe", .game = "Chrono Trigger.exe", .watch = watch,
        .linger_ms = 5000,
        .log = "CTDS.log", .port = 27466,
        .topics = topics, .steps = names, .steps_topic = STEPS, .calls = 100, .bytes = 500000, .top = TOP_32,
    };
    return &h;
}

/* ------------------------------------------------------------------ the save */
static uint32_t canvas;
static uint8_t people[SAVE_N], roster[36], story[2048];
#define S(a) (people + ((a) - SAVE_AT))
static const char *where = "starting";
static int playing;                         /* a game is loaded: a field or the world map was seen since the title */

static void scene(const char *now) {
    if (strcmp(now, where)) plat_log("scene: %s", now);
    where = now;
    Buf b = begin();
    put(&b, "\"at\":\"%s\"", now);
    set(SCENE, &b);
}

static int utf8(const uint8_t *s, uint32_t n) {
    for (uint32_t i = 0; i < n; i++) {
        int more = s[i] < 0x80 ? 0 : s[i] >= 0xC2 && s[i] < 0xE0 ? 1 : (s[i] & 0xF0) == 0xE0 ? 2 : -1;
        if (more < 0 || s[i] < 0x20) return 0;
        while (more--) if (++i >= n || (s[i] & 0xC0) != 0x80) return 0;
    }
    return 1;
}
static void name(Buf *b, uint32_t id) {
    const uint8_t *s = S(NAMES) + 24 * id;
    uint32_t n = g32(s + 0x10), room = g32(s + 0x14);
    uint8_t t[33] = { 0 };
    if (!n || n > 32 || room < n) return;
    if (room < 16) memcpy(t, s, n < 16 ? n : 15);
    else if (!rd(g32(s), t, n)) return;
    if (utf8(t, n)) put(b, ",\"name\":"), put_text(b, (const char *)t);
}

/* 1: the roster and its people look like a loaded game */
static int party(void) {
    Buf b = begin();
    int n = 0;
    uint32_t seen = 0;
    put(&b, "\"members\":[");
    for (int k = 0; k < 9; k++) {
        uint32_t id = g32(roster + 4 * k);
        if (id > 6 || seen >> id & 1) continue;
        const uint8_t *r = S(HERO) + id * HERO_N;
        uint32_t mhp = g32(r + 0x10), hp = g32(r + 0x14), mmp = g32(r + 0x18), mp = g32(r + 0x1C), level = g32(r + 0x40), tp = g32(r + 0x98), techs = g32(S(TECHS) + 4 * id);
        if (!mhp || mhp > 999 || hp > mhp || mmp > 99 || mp > mmp || !level || level > 99 || techs > 8) continue;
        seen |= 1u << id;
        put(&b, "%s{\"id\":%u", n++ ? "," : "", id);
        name(&b, id);
        put(&b, ",\"front\":%s,\"level\":%u,\"hp\":%u,\"maxHp\":%u,\"mp\":%u,\"maxMp\":%u,\"techs\":%u", k < 3 ? "true" : "false", level, hp, mhp, mp, mmp, techs);
        if (tp && tp <= 1000) put(&b, ",\"tp\":%u", tp); /* 1000 is the dearest */
        put(&b, "}");
    }
    put(&b, "]");
    if (n) set(PARTY, &b);
    return n;
}
static void saved(void) {
    Buf b = begin();
    put(&b, "\"story\":%u,\"flags\":\"", g8(story));
    for (int i = 1; i < 512; i++) put(&b, "%02x", story[4 * i]);
    put(&b, "\"");
    set(SAVED, &b);
}
static void place(int in_room, uint32_t room) {
    static uint32_t told = ~0u;
    Buf b = begin();
    if (in_room && room < ROOMS) put(&b, "\"room\":%u", room);
    else room = ROOMS;
    if (told != room && room < ROOMS) plat_log("room: %u, story %02x", room, g8(story));
    told = room;
    set(PLACE, &b);
}

/* ------------------------------------------------------------------ which screen */
enum { UNKNOWN, FIELD, WORLD, MENU, TITLE };
static uint32_t field_scene;

static int kind_of(uint32_t vt) {
    static uint32_t met[24], nmet;
    uint32_t v = vt - base;
    if (v == VT_FIELD) return FIELD;
    if (v == VT_WORLD) return WORLD;
    for (size_t i = 0; i < sizeof VT_MENU / 4; i++) if (v == VT_MENU[i]) return MENU;
    for (size_t i = 0; i < sizeof VT_TITLE / 4; i++) if (v == VT_TITLE[i]) return TITLE;
    if (v < EXE_SIZE) { /* one of the game's own: worth knowing */
        for (uint32_t i = 0; i < nmet; i++) if (met[i] == v) return UNKNOWN;
        if (nmet < 24) met[nmet++] = v, plat_log("screen: a kind not known, %06x", v);
    }
    return UNKNOWN;
}
/* -1: could not be read. The scene and its children; a menu over a field counts as the menu. */
static int screen(int *in_field) {
    uint32_t d, run, vt, v[2], child[16];
    uint8_t b[64];
    int found = UNKNOWN;
    *in_field = 0, field_scene = 0;
    if (!rd32(dll + DIRECTOR_PTR, &d) || !ok(d) || !rd32(d + RUNNING_SCENE, &run)) return -1;
    if (!run) return UNKNOWN; /* between two scenes */
    if (!rd32(run, &vt) || !rd(run + CHILDREN, b, 8)) return -1;
    v[0] = g32(b), v[1] = g32(b + 4);
    uint32_t n = ok(v[0]) && v[1] > v[0] ? (v[1] - v[0]) / 4 : 0;
    if (n > 16) n = 16;
    if (n && !rd(v[0], b, 4 * n)) return -1;
    for (uint32_t i = 0; i < n; i++) child[i] = g32(b + 4 * i);
    for (int i = -1; i < (int)n; i++) {
        uint32_t at = i < 0 ? run : child[i];
        if (i >= 0 && (!ok(at) || !rd32(at, &vt))) continue;
        int k = kind_of(vt);
        if (k == FIELD) *in_field = 1, field_scene = at;
        if (k == MENU || (k != UNKNOWN && found != MENU)) found = k;
    }
    return found;
}
static int fighting(void) {
    uint32_t impl, mode, layer, vt;
    return field_scene && rd32(field_scene + FIELD_IMPL, &impl) && ok(impl) && rd32(impl + FIELD_MODE, &mode) && mode == 1 &&
           rd32(impl + FIELD_BATTLE, &layer) && ok(layer) && rd32(layer, &vt) && vt == base + VT_BATTLE;
}

/* ------------------------------------------------------------------ battle */
static int looks, battle_fails;             /* looks at this battle so far */

/* the page keeps the last battle it was told, so it has to be taken back */
static void no_battle(void) {
    if (!topic[BATTLE].body) return;
    Buf b = begin();
    put(&b, "\"active\":false,\"foes\":[],\"friends\":[]");
    set(BATTLE, &b);
}
static void battle_over(void) {
    if (!looks) return;
    looks = battle_fails = 0;
    plat_log("battle: over");
    no_battle();
}
static void battle(void) {
    uint8_t f[11 * FIGHTER_N], ids[32], show[48];
    if (++looks < 2) return;                /* the first look may fall into the start of the fight */
    if (!rd(canvas + FIGHTERS, f, sizeof f) || !rd(canvas + FOE_IDS, ids, sizeof ids) || !rd(canvas + SHOWN, show, sizeof show)) {
        if (++battle_fails == 3) no_battle(), step_to(FIGHT, 2, "the battle could not be read");
        return;
    }
    Buf b = begin();
    int n = 0, foes = 0;
    put(&b, "\"active\":true,\"foes\":[");
    for (int i = 0; i < 8; i++) {
        const uint8_t *r = f + (3 + i) * FIGHTER_N;
        uint32_t id = g32(ids + 4 * i), hp = g16(r + 3), mhp = g16(r + 5);
        if (id >= MONSTERS || !hp || hp > mhp) continue;
        put(&b, "%s{\"slot\":%d,\"id\":%u,\"hp\":%u,\"maxHp\":%u,\"shown\":%s,\"elements\":[%u,%u,%u,%u]}", foes++ ? "," : "", i, id, hp, mhp,
            g32(show + 44) && g32(show + 4 * (3 + i)) ? "true" : "false", r[0x3F], r[0x40], r[0x41], r[0x42]);
        if (looks == 2) plat_log("battle: enemy %u, %u of %u HP, elements %u %u %u %u", id, hp, mhp, r[0x3F], r[0x40], r[0x41], r[0x42]);
    }
    put(&b, "],\"friends\":[");
    for (int i = 0; i < 3; i++) {
        const uint8_t *r = f + i * FIGHTER_N;
        uint32_t id = g32(roster + 4 * i), hp = g16(r + 3), mhp = g16(r + 5), mp = g16(r + 7), mmp = g16(r + 9);
        if (id > 6 || !mhp || mhp > 999 || hp > mhp || mmp > 99 || mp > mmp) continue;
        put(&b, "%s{\"id\":%u,\"hp\":%u,\"maxHp\":%u,\"mp\":%u,\"maxMp\":%u}", n++ ? "," : "", id, hp, mhp, mp, mmp);
    }
    put(&b, "]");
    if (!n && !foes) return;                /* not filled in yet */
    battle_fails = 0;
    set(BATTLE, &b), step_to(FIGHT, 1, NULL);
}

/* ------------------------------------------------------------------ one look at the game */
static int fails, stopped;

static void stop(const char *why) {
    stopped = 1;
    plat_log("stopped reading: %s", why);
    for (int i = PARTY; i < NTOPICS; i++) forget(i);
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps();
    scene("stopped");
}


static void title(void) {
    battle_over();
    for (int i = PARTY; i < NTOPICS; i++) if (i != BATTLE) forget(i);
    playing = 0;
    scene("title");
}

/* how long until the next look */
static uint32_t tick(void) {
    static uint32_t second, known_at;
    static int no_screen;
    uint32_t now = plat_ms(), room = ROOMS;
    int each_second = now - second >= 1000, in_field;
    if (!rd32(base + CANVAS_PTR, &canvas)) goto bad;
    if (!ok(canvas)) { title(); return 1000; }
    int kind = screen(&in_field);
    if (kind < 0) {
        if (++no_screen == 10) step_to(SCREEN, 2, "the screen the game shows could not be read");
    } else {
        no_screen = 0;
        if (kind) step_to(SCREEN, 1, NULL);
    }
    if (kind > 0) known_at = now;
    if (kind == TITLE) { fails = 0; title(); return 1000; }
    if (!playing) {
        /* without the screen, a save that looks right has to do */
        if (kind != FIELD && kind != WORLD && step[SCREEN] != 2) { fails = 0; title(); return 1000; }
        each_second = 1;
    }
    int fight = in_field && fighting();
    if (each_second) {
        second = now;
        if (!rd(canvas + SAVE_AT, people, sizeof people) || !rd(canvas + ROSTER, roster, sizeof roster) || !rd(canvas + STORY, story, sizeof story)) goto bad;
        if (party()) playing = 1, step_to(SAVE, 1, NULL), saved();
        else if (!playing) { fails = 0; title(); return 1000; }
    }
    if (in_field && !rd32(canvas + ROOM, &room)) goto bad;
    fails = 0;
    if (kind >= 0 && (in_field || kind == WORLD)) place(in_field, room);
    if (fight) battle();
    else battle_over();
    if (fight) scene("battle");
    else if (kind == MENU) scene("menu");
    else if (kind == FIELD) scene("field");
    else if (kind == WORLD) scene("world");
    else if (now - known_at >= UNKNOWN_MS || !strcmp(where, "title")) scene("other");
    return fight ? BATTLE_MS : FIELD_MS;
bad:
    if (++fails >= 3 && plat_alive()) step_to(SAVE, 2, "the game's memory could not be read"), stop("the game's memory could not be read");
    return FIELD_MS;
}

/* ------------------------------------------------------------------ finding the game */
static void new_session(void) {
    for (int i = SCENE; i < NTOPICS; i++) if (i != ART) forget(i);
    session_new();
    fails = stopped = playing = looks = battle_fails = 0;
    steps_clear();
}

/* 1 the build this file knows, 0 another, -1 could not be read */
static int same_build(uint32_t mod, uint32_t stamp, uint32_t size) {
    uint32_t is_stamp, is_size;
    return mem_program(mod, &is_stamp, &is_size) ? is_stamp == stamp && is_size == size : -1;
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    char cache[1024];
    (void)again;
    snprintf(cache, sizeof cache, "%s/cache", own_dir);
    art_setup(game_dir, cache);

    uint32_t pid = 0, seen = 0, look = plat_ms(), next = look;
    int live = 0, tries = 0, was = 0;
    new_session();
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\",\"build\":\"" BUILD_NAME "\"");
    set(HELLO, &b);
    if (link_token_missing()) plat_log("link: DroidDeck gave no token; is the companion turned on for this game?");
    while (!plat_quit()) {
        int link = link_poll();
        uint32_t now = plat_ms();
        if (!link) { /* nobody is looking: the game is left alone */
            was = 0;
            plat_sleep(250);
            continue;
        }
        if (!was) slow_from_now();
        was = 1;
        if (live && !plat_alive()) plat_log("game: closed"), plat_close(), live = 0, pid = 0, new_session();
        if (!live && (int32_t)(now - look) >= 0) {
            look = now + 1000;
            uint32_t p = plat_find(GAME_EXE);
            if (p != pid) {
                if (pid) new_session();
                pid = p, seen = now, tries = 0;
                if (p) plat_log("game: it is running");
            }
            if (!pid) scene("starting");
            else if (step[ATTACHED] == 2) scene("stopped");
            else if (step[BUILD] == 2) scene("unsupported");
            else if (now - seen < SETTLE_MS) scene("starting");
            else if (!(base = (uint32_t)plat_module(pid, GAME_EXE)) || !(dll = (uint32_t)plat_module(pid, GAME_DLL)) || !plat_open(pid)) {
                if (++tries >= 3) step_to(ATTACHED, 2, "the game could not be opened for reading");
            } else {
                int same = same_build(base, EXE_STAMP, EXE_SIZE);
                if (same == 1) same = same_build(dll, DLL_STAMP, DLL_SIZE);
                if (same < 0) {
                    plat_close();
                    if (++tries >= 3) step_to(ATTACHED, 2, "the game's memory could not be read");
                } else {
                    step_to(ATTACHED, 1, NULL);
                    if (same) step_to(BUILD, 1, NULL), live = 1, next = now;
                    else step_to(BUILD, 2, "this version of the game is not known"), plat_close();
                }
            }
        }
        if (live && !stopped && (int32_t)(now - next) >= 0) {
            next = now + tick();
            const char *why = stopped ? NULL : too_slow_look(); /* tick() may have stopped it */
            if (why) stop(why);
        }
        if (live && playing) art_start();
        b = begin(), art_body(&b), set(ART, &b);
        if (rate_look(10000)) steps();
        flush(link == 2);
        plat_sleep(50);
    }
    plat_close();
}
