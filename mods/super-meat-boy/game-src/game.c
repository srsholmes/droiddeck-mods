/* Reads Super Meat Boy from outside and tells the page what it read. It only ever reads. What the numbers mean for the
 * player is worked out on the page (src/logic). The frame of this file (topics, steps, the budget) is game-link/native.
 *
 *   ten times a second:  which screen, which level, deaths, the result
 *   once a second, and right after a finish:  the table of all levels, 7 KB */
#include "addr.h"
#include "helper.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

#define EXPORTER "0.1.0"
#ifndef SETTLE_MS
#define SETTLE_MS 8000u /* the game's start is left alone */
#endif
#define TICK_MS 100u
#define TABLE_MS 1000u
#define NEVER 1e8f /* the game's time for "not beaten" */

enum { HELLO, STEPS, STATUS, PLACE, RESULT_T, PROGRESS, NTOPICS };
enum { ATTACHED, BUILD, SAVE, NSTEPS };

const Helper *helper(void) {
    static const char *const watch[] = { GAME_EXE, NULL };
    static const char *const topics[] = { "hello", "steps", "status", "place", "result", "progress", NULL };
    static const char *const names[] = { "attached", "build", "progress", NULL };
    static const Helper h = {
        .title = "Super Meat Boy", .version = EXPORTER, .starter = GAME_EXE, .game = GAME_EXE, .watch = watch, .linger_ms = 5000,
        .log = "SMBDS.log", .port = 27490, .topics = topics, .steps = names, .steps_topic = STEPS,
        .calls = 100, .bytes = 200000, .top = TOP_32,
    };
    return &h;
}

#define STORY 313 /* the records after these are the demo and Super Meat World */
static uint32_t base;
static uint8_t table[NLEVELS * 12], tail[TAIL_N]; /* the last good ones */
static int have;                                  /* table and tail hold the player's save */
static float f32(const uint8_t *p) { float f; memcpy(&f, p, 4); return f; }

static const char *where = "";
static void status(const char *now) {
    if (!strcmp(now, where)) return;
    plat_log("stage: %s", now);
    where = now;
    Buf b = begin();
    put(&b, "\"stage\":\"%s\"", now);
    set(STATUS, &b);
}
/* One line for each kind of refused value; the next one only after it was good again. */
static int refused;
static void refuse(const char *what, double value) {
    if (!refused) plat_log("refused: %s %g", what, value);
    refused = 1;
}

/* ------------------------------------------------------------------ the save */
/* The record of a level, as in the game's chapter files; -1 for what has none (bosses, glitch levels). */
static int record(uint32_t chapter, uint32_t world, uint32_t level) {
    static const int start[] = { -1, 0, 52, 104, 156, 208, 260, 270 };
    if (chapter < 1 || chapter > 7) return -1;
    uint32_t side = chapter == 6 ? 5 : 20;
    if (world < 2) return level < side ? start[chapter] + (int)(world * side + level) : -1;
    if (chapter > 5 || world > 5 || level > 2) return -1;
    if (chapter == 5 && world == 3) return 310 + (int)level; /* the game keeps The Kid's zone apart */
    return start[chapter] + 40 + (int)((world - 2) * 3 + level);
}
/* Whether both look like a save. Nothing is taken from one that does not. */
static int sane(const uint8_t *levels, const uint8_t *t) {
    if (g32(t + DEATHS) > 100000000u) { refuse("deaths", g32(t + DEATHS)); return 0; }
    for (int c = 1; c <= 7; c++) {
        const uint8_t *r = t + CHAPTERS + 12 * c;
        if (r[0] > 20 || r[1] > 20 || r[2] > 20 || r[3] > 12 || r[6] > 4) { refuse("totals of chapter", c); return 0; }
    }
    int zeros = 0;
    for (int i = 0; i < STORY; i++) {
        float s = f32(levels + 12 * i);
        if (!(s >= 0 && s <= NEVER)) { refuse("time of level", i); return 0; }
        zeros += s == 0;
        if (g32(levels + 12 * i + 4) > 0xFFFF) { refuse("flags of level", i); return 0; }
    }
    if (zeros > 3) { refuse("empty times", zeros); return 0; } /* three records belong to no level */
    refused = 0;
    return 1;
}
/* The levels of warp zones: the last 12 records of chapters 1 to 5, and The Kid's. */
static int in_zone(int i) { return i >= 310 || (i < 260 && i % 52 >= 40); }
/* The best time in a record; NEVER when it holds none. When a zone is beaten the game writes 5 s for each of its levels. */
static float best(int i) {
    float s = f32(table + 12 * i);
    return s > 0 && !(in_zone(i) && s == 5.0f) ? s : NEVER;
}
static void progress(void) {
    Buf b = begin();
    int n = 0;
    put(&b, "\"deaths\":%u,\"open\":%u,\"chapters\":[", g32(tail + DEATHS), g32(tail + UNLOCKS) & 0x7F);
    for (int c = 1; c <= 7; c++) {
        const uint8_t *r = tail + CHAPTERS + 12 * c;
        put(&b, "%s{\"light\":%u,\"dark\":%u,\"bandages\":%u,\"warpLevels\":%u,\"warps\":%u,\"flags\":%u}", c > 1 ? "," : "", r[0], r[1], r[2], r[3], r[6], g16(r + 4));
    }
    put(&b, "],\"levels\":[");
    for (int i = 0; i < STORY; i++) {
        float s = best(i);
        uint32_t flags = g32(table + 12 * i + 4);
        if (s >= NEVER && !flags) continue;
        put(&b, "%s[%d,%u", n++ ? "," : "", i, flags);
        if (s < NEVER) put(&b, ",%.3f", s);
        put(&b, "]");
    }
    put(&b, "]");
    set(PROGRESS, &b);
}

/* ------------------------------------------------------------------ this level */
static struct {
    uint32_t chapter, world, level;
    int on;                /* in a level since `since` */
    uint32_t deaths;       /* the total when the player came in */
    uint32_t last, ms;     /* time spent, without the pauses */
    int fresh;             /* the result was seen empty in this visit, so a time there is of this visit */
    int known;             /* the save says what follows; not so for bosses and glitch levels */
    float before;          /* best time and flags before the attempt */
    uint32_t flags;
} visit;
static int finished;       /* the result was told; take it back at the next attempt */
static float reached;      /* its time */
static int kept;           /* whether the game keeps such a time as a best one */
static int bandage;        /* and whether it brought the bandage */
static int look_again;     /* the table right after a finish */

static void no_place(void) {
    Buf b = begin();
    put(&b, "\"active\":false");
    set(PLACE, &b);
}
static int story(uint32_t chapter, uint32_t world, uint32_t level) {
    return chapter >= 1 && chapter <= 7 && world <= 6 && (level <= 19 || level == 98 || level == 99); /* 98: the pad of the glitch level */
}
static void tell_place(uint32_t chapter, uint32_t world, uint32_t level, int in_level, uint32_t deaths) {
    if (!story(chapter, world, level)) { no_place(); return; }
    Buf b = begin();
    put(&b, "\"active\":true,\"chapter\":%u,\"world\":%u,\"level\":%u", chapter, world, level);
    if (in_level && deaths != ~0u) put(&b, ",\"deaths\":%u", deaths);
    if (in_level) put(&b, ",\"seconds\":%u", visit.ms / 1000);
    set(PLACE, &b);
}
static void no_result(void) {
    if (!finished) return;
    finished = 0;
    Buf b = begin();
    put(&b, "\"active\":false");
    set(RESULT_T, &b);
}
/* The best time and flags the level had, for the result to be compared with. */
static void remember(void) {
    int r = record(visit.chapter, visit.world, visit.level);
    visit.known = r >= 0 && have;
    visit.before = visit.known ? best(r) : NEVER;
    visit.flags = visit.known ? g32(table + 12 * r + 4) : 0;
}
/* The next attempt. The table may still be from before the finish, so what that one brought is kept in mind. */
static void again(void) {
    float last = reached < visit.before ? reached : visit.before;
    uint32_t got = visit.flags | (uint32_t)bandage;
    int counts = kept && visit.known;
    no_result();
    remember();
    if (!counts) return;
    if (last < visit.before) visit.before = last;
    visit.flags |= got & 3;
}
static void tell_result(void) {
    int r = record(visit.chapter, visit.world, visit.level);
    Buf b = begin();
    put(&b, "\"active\":true,\"chapter\":%u,\"world\":%u,\"level\":%u,\"time\":%.3f", visit.chapter, visit.world, visit.level, reached);
    if (!kept) { set(RESULT_T, &b); return; } /* not to be compared with the save */
    if (visit.before < NEVER) put(&b, ",\"before\":%.3f", visit.before);
    else if (visit.known && !(visit.flags & 2)) put(&b, ",\"first\":true");
    bandage = visit.known && !(visit.flags & 1) && table[12 * r + 4] & 1;
    if (bandage) put(&b, ",\"bandage\":true");
    set(RESULT_T, &b);
}
static void leave(void) {
    visit.on = 0;
    no_result();
}

static const char *screen(uint32_t menu, int shown) {
    switch (menu) {
    case 0: return shown ? "playing" : NULL;
    case 1: case 2: case 4: case 5: case 7: case 10: case 22: case 23: return "levels";
    case 3: case 6: case 8: return "chapters";
    case 17: case 18: case 19: return "paused";
    case 11: case 12: case 13: case 14: case 15: case 16: return "menu";
    default: return NULL; /* a state not known: the last one stays */
    }
}

/* One look. 0 when the game could not be read. */
static int look(void) {
    static uint32_t table_at;
    uint8_t globals[GLOBALS_N], menus[MENU_PTR_N], m[MENU_N], r[FINISH_N];
    uint32_t data, menu, now = plat_ms(), world = 0;
    if (!mem_read(base + GLOBALS, globals, sizeof globals) || !mem_read(base + MENU_PTR, menus, sizeof menus)) return 0;
    data = g32(globals + DATA_PTR), menu = g32(menus);
    if (!data || !menu) { leave(), no_place(), status("menu"); return 1; } /* the game is still setting up */
    if (data & 3 || menu & 3) { refuse("a pointer", data & 3 ? data : menu); return 0; }
    uint8_t t[TAIL_N];
    if (!mem_read(menu + MENU_LEVEL, m, sizeof m) || !mem_read(base + FINISH, r, sizeof r) || !mem_read(data + TAIL, t, sizeof t)) return 0;

    uint32_t state = g32(m + (MENU_STATE - MENU_LEVEL)), pending = g32(r + PENDING);
    const char *at = !state && g16(m + (MENU_REPLAY - MENU_LEVEL)) ? "menu" : screen(state, globals[SHOWN]);
    if (!at) at = visit.on ? where : !strcmp(where, "starting") || !where[0] ? "menu" : where;
    int in_level = !strcmp(at, "playing") || !strcmp(at, "paused") || !strcmp(at, "finished");
    float result = f32(r + RESULT);
    int done = result >= 0.05f && result < 100000; /* nobody is that fast, or that patient */

    if (in_level && g32(t + AT_WORLD) - 2 < 4 && g32(t + AT_LEVEL) > 2) {
        at = where; /* the way into a warp zone: the level is still the one before */
    } else if (!in_level) {
        leave();
        if (!strcmp(at, "levels")) {
            uint32_t chapter = g32(t + AT_CHAPTER);
            static int told;
            uint32_t other;
            if (!mem_u32(menu + MENU_WORLD, &world)) return 0;
            if (!told && now - table_at >= TABLE_MS && mem_u32(base + CHAPTER, &other) && other != chapter)
                told = 1, plat_log("the game names two chapters: %u, shown, and %u", chapter, other);
            uint32_t level = g32(m), sign;
            uint8_t s[8];
            /* on a warp zone's sign the level is still the one before, or the zone's own number after coming out of it */
            if (mem_u32(menu + MENU_SIGN, &sign) && sign && !(sign & 3) && mem_read(sign, s, sizeof s) && g32(s + 4) == SIGN_ZONE && g32(s) < 4)
                world = 2 + g32(s), level = 0;
            tell_place(chapter, world, level, 0, 0);
        } else no_place();
    } else {
        uint32_t chapter = g32(t + AT_CHAPTER), level = g32(t + AT_LEVEL), deaths = g32(t + DEATHS), here;
        world = g32(t + AT_WORLD);
        if (g32(m) == 99 && world < 2) level = 99;
        if (!visit.on || visit.chapter != chapter || visit.world != world || visit.level != level) {
            no_result();
            memset(&visit, 0, sizeof visit);
            visit.on = 1, visit.chapter = chapter, visit.world = world, visit.level = level, visit.deaths = deaths, visit.last = now;
            remember();
        }
        if (deaths < visit.deaths) visit.deaths = deaths; /* another save */
        if (strcmp(at, "paused")) {
            if (!finished && (pending || done)) visit.ms += now - visit.last;
            if (!done) { /* without `pending` it is the replay, and the result stays; so it does while the next level comes */
                if (finished && pending && !g32(globals + LEAVING)) again();
                visit.fresh = 1;
            } else if (visit.fresh && story(chapter, world, level) && (!finished || result != reached)) {
                if (finished) again(); /* another attempt while nobody was looking */
                uint32_t who = g32(r + WHO);
                finished = 1, look_again = 1, reached = result;
                kept = who != 7 && who != 14 && !g32(menus + RACE); /* Meat Ninja and Mr. Minecraft */
                tell_result();
                plat_log("finished: %u-%u, world %u, in %.3f s", chapter, level + 1, world, reached);
            }
            if (finished) at = "finished";
        }
        visit.last = now;
        here = deaths - visit.deaths;
        tell_place(chapter, world, level, 1, deaths > 100000000u ? ~0u : here);
    }

    if (now - table_at >= TABLE_MS || look_again) {
        static uint8_t fresh[sizeof table];
        uint32_t loaded;
        if (!mem_u32(data + LOADED, &loaded) || !mem_read(data + LEVELS, fresh, sizeof fresh)) return 0;
        table_at = now;
        if (loaded == 1 && sane(fresh, t)) {
            int first = !have;
            memcpy(table, fresh, sizeof table), memcpy(tail, t, sizeof tail);
            have = 1;
            step_to(SAVE, 1, NULL);
            progress();
            if (first && visit.on && !finished) remember();
            if (finished) tell_result(); /* the game may write the bandage down a moment later */
        } else if (loaded == 1) step_to(SAVE, 2, "the save in memory does not look right");
        else if (loaded) refuse("the loaded mark", loaded), step_to(SAVE, 2, "the save in memory does not look right");
        look_again = 0;
    }
    status(at);
    return 1;
}

/* ------------------------------------------------------------------ finding the game */
static void clean(void) {
    forget(PROGRESS);
    no_place();
    finished = 1, no_result();
    memset(&visit, 0, sizeof visit);
    have = finished = look_again = refused = 0;
}
/* The game's version is told once it is known to be the right one. */
static void hello(int known) {
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\"%s", known ? ",\"game\":\"" BUILD_NAME "\"" : "");
    set(HELLO, &b);
}
static void new_session(void) {
    clean();
    session_new();
    hello(0);
    steps_clear();
    where = "";
    status("starting");
}
static void stop(const char *why) {
    plat_log("stopped reading: %s", why);
    clean();
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps();
    status("stopped");
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    uint32_t pid = 0, seen = 0, next = plat_ms(), stamp, size;
    int live = 0, over = 0, tries = 0, fails = 0, was = 0;
    (void)game_dir, (void)own_dir, (void)again;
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
        if (!was) slow_from_now(), visit.last = now;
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
                pid = p, seen = now, tries = 0, over = 0;
                if (p) plat_log("game: it is running");
            }
            if (pid && !over && now - seen >= SETTLE_MS) {
                base = (uint32_t)plat_module(pid, GAME_EXE);
                if (!base || !plat_open(pid)) {
                    if (++tries >= 5) over = 1, step_to(ATTACHED, 2, "the game could not be opened for reading"), stop("the game could not be opened for reading");
                } else if (!mem_program(base, &stamp, &size)) {
                    plat_close();
                    if (++tries >= 5) over = 1, step_to(ATTACHED, 2, "the game could not be read"), stop("the game could not be read");
                } else {
                    live = 1, fails = 0;
                    step_to(ATTACHED, 1, NULL);
                    if (size != EXE_SIZE) {
                        char why[80];
                        snprintf(why, sizeof why, "made for " BUILD_NAME "; this one is %08x, %x bytes", stamp, size);
                        over = 1;
                        step_to(BUILD, 2, why);
                        status("unsupported");
                    } else hello(1), step_to(BUILD, 1, NULL);
                    slow_from_now();
                }
            }
        } else if (live && !over && (int32_t)(now - next) >= 0) {
            next = now + TICK_MS;
            if (look()) fails = 0;
            else if (++fails >= 30 && plat_alive()) over = 1, stop("the game's memory could not be read");
            const char *why = over ? NULL : too_slow_look();
            if (why) over = 1, stop(why);
            if (rate_look(30000)) steps();
        }
        flush(link == 2);
        plat_sleep(25);
    }
}
