/* Reads Sonic Mania from outside and tells the page what it read. It only ever reads. Everything the page shows of an act
 * comes from here: where things are from the player's own Data.rsdk, what became of them from the running game.
 *
 *   each tick:            whether a scene is being loaded
 *   five times a second:  the scene, the player
 *   once a second:        the giant rings and star posts of the act, the save
 *
 * No address is trusted before it was proven: the scene against the list in Data.rsdk, the player and the save by their values,
 * each ring and post by the place and number the act's file gives it. The frame of this file is game-link/native. */
#include "addr.h"
#include "helper.h"
#include "pack.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define EXPORTER "0.1.0"
#ifndef SETTLE_MS
#define SETTLE_MS 8000u /* the game's start is left alone */
#endif
#ifndef COMES_MS
#define COMES_MS 5000u /* the player comes into an act a moment after it was loaded; what is odd for longer is wrong */
#endif
#ifndef LEAVE_MS
#define LEAVE_MS 4000u /* a menu or a stage that is named so long is there, though its loading was not seen */
#endif
#ifndef OUTRO_MS
#define OUTRO_MS 60000u /* the same for an act: it is named before the outro of the one before, which takes some seconds */
#endif
#define TICK_MS 50u
#define AT_MS 200u       /* where the player is; the page moves him on in between */
#define MARKS_MS 1000u

enum { HELLO, STEPS, STATUS, ACT, MARKS, PLAYER, SAVE_T, AT, NTOPICS };
enum { ATTACHED, BUILD, FILES, SCENE_S, SAVE_S, NSTEPS };

const Helper *helper(void) {
    static const char *const watch[] = { GAME_EXE, NULL };
    static const char *const topics[] = { "hello", "steps", "status", "act", "marks", "player", "save", "at", NULL };
    static const char *const names[] = { "attached", "build", "files", "scene", "save", NULL };
    static const Helper h = {
        .title = "Sonic Mania", .version = EXPORTER, .starter = GAME_EXE, .game = GAME_EXE, .watch = watch, .linger_ms = 5000,
        .log = "SMDS.log", .port = 27500, .topics = topics, .steps = names, .steps_topic = STEPS,
        .calls = 60, .bytes = 64u << 10, .top = TOP_32,
    };
    return &h;
}

static uint32_t base;
static GameConfig config;
static int files; /* 0 not read yet, 1 Data.rsdk is known, 2 it can't be read */

static const char *where = "";
static void status(const char *now) {
    if (!strcmp(now, where)) return;
    plat_log("stage: %s", now);
    where = now;
    Buf b = begin();
    put(&b, "\"stage\":\"%s\"", now);
    set(STATUS, &b);
}

/* ------------------------------------------------------------------ files for the page */
/* A file for the page: "SMDS", u32 number, u32 count, then for each part: char name[24], u32 start, u32 size; then the
 * parts. plat_save writes the first 8 bytes last, so a page that reads the right number has the whole file. */
#define PARTS 14
static int bundle(const char *file, uint32_t number, const char *const from[][2]) {
    uint8_t *part[PARTS] = { 0 }, *all = NULL;
    size_t size[PARTS] = { 0 }, n = 0, total;
    int good = 1;
    while (n < PARTS && from[n][0]) {
        part[n] = pack_get(from[n][1], &size[n]);
        if (!part[n]) plat_log("%s: no %s in Data.rsdk", file, from[n][1]), good = 0;
        n++;
    }
    total = 12 + 32 * n;
    for (size_t i = 0; i < n; i++) total += size[i];
    if (good && (all = calloc(1, total))) {
        size_t at = 12 + 32 * n;
        uint32_t head[2] = { number, (uint32_t)n };
        memcpy(all, "SMDS", 4), memcpy(all + 4, head, 8);
        for (size_t i = 0; i < n; i++) {
            uint32_t place[2] = { (uint32_t)at, (uint32_t)size[i] };
            uint8_t *e = all + 12 + 32 * i;
            snprintf((char *)e, 24, "%s", from[i][0]), memcpy(e + 24, place, 8);
            memcpy(all + at, part[i], size[i]), at += size[i];
        }
        good = plat_save(file, all, total);
    } else good = 0;
    for (size_t i = 0; i < n; i++) free(part[i]);
    free(all);
    return good;
}
#define S "Data/Sprites/"
static const char *const art[][2] = {
    { "display.gif", S "Global/Display.gif" }, { "hud.bin", S "Global/HUD.bin" }, { "title.bin", S "Global/TitleCard.bin" },
    { "items.gif", S "Global/Items.gif" }, { "ring.bin", S "Global/Ring.bin" },
    { "objects.gif", S "Global/Objects.gif" }, { "post.bin", S "Global/StarPost.bin" },
    { "objects2.gif", S "Global/Objects2.gif" }, { "sign.bin", S "Global/SignPost.bin" },
    { "emeralds.gif", S "Special/Emeralds.gif" }, { "results.bin", S "Special/Results.bin" },
    { "select.gif", S "UI/SaveSelectEN.gif" }, { "select.bin", S "UI/SaveSelect.bin" }, { NULL, NULL },
};
#undef S
static uint32_t number, art_number; /* of the files written last; never the same for two contents */
static void open_files(void) {
    size_t n;
    uint8_t *b = pack_open() ? pack_get("Data/Game/GameConfig.bin", &n) : NULL;
    files = b && read_config(b, n, &config) ? 1 : 2;
    free(b);
    if (files == 2) { step_to(FILES, 2, "Data.rsdk could not be read"); return; }
    plat_log("Data.rsdk: %d scenes, %d classes", config.n, config.nnames);
    number = art_number = plat_ms() | 1;
    if (!bundle("art.bin", art_number, art)) art_number = 0;
    step_to(FILES, 1, NULL);
}

/* ------------------------------------------------------------------ the act */
static int pos = -1, seen_pos = -1;   /* the scene that is told; the one read last */
static Act act;
static int have_act;                  /* act belongs to pos */
static enum { UNKNOWN, OPEN, USED, PASSED } mark[MAX_THINGS];
static int wrong[MAX_THINGS];         /* told in the log already */
static int was_open;                  /* a giant ring was open in this act: so it is no Time Attack */
static int proven;                    /* the player had sane values in this scene */
static uint32_t visit;                /* counts the acts, so that the page never puts a place of one into another */
static int saved_rings = -1;          /* the save's bits of used rings; -1: not known */

static void no_act(void) {
    Buf b = begin();
    put(&b, "\"active\":false");
    set(ACT, &b);
    forget(MARKS), forget(PLAYER), forget(AT);
    have_act = proven = 0;
}
static void things(Buf *b, int kind, const char *name) {
    int n = 0;
    put(b, ",\"%s\":[", name);
    for (int i = 0; i < act.n; i++) {
        const Thing *t = &act.at[i];
        if (t->kind != kind || (kind == RING && t->id <= 0)) continue; /* the game never opens a ring without a number */
        put(b, "%s{", n++ ? "," : "");
        if (kind != GOAL) put(b, "\"id\":%d,", t->id);
        put(b, "\"x\":%d,\"y\":%d}", t->x >> 16, t->y >> 16);
    }
    put(b, "]");
}
/* Whether this is what stands there. The height is not compared: Press Garden 1 moves all up and down. */
static int stands(const Thing *t, const uint8_t *b) {
    return g16(b + CLASS_ID) && (int32_t)g32(b + POS_X) == t->x && (int32_t)g32(b + THING_ID) == t->id;
}
/* Whether the act that is named is in memory: one of its rings or posts stands where its file says. -1: it has none to tell by. */
static int came(const SceneEntry *e) {
    static const SceneEntry *of;
    static Act next;
    static int known;
    int asked = 0;
    if (of != e) {
        char stage[80], scene[80];
        size_t nstage = 0, nscene = 0;
        snprintf(stage, sizeof stage, "Data/Stages/%s/StageConfig.bin", e->folder);
        snprintf(scene, sizeof scene, "Data/Stages/%s/Scene%s.bin", e->folder, e->id);
        uint8_t *a = pack_get(stage, &nstage), *b = pack_get(scene, &nscene);
        known = a && b && read_act(&config, a, nstage, b, nscene, e->filter, &next);
        free(a), free(b);
        of = e;
    }
    for (int i = 0; known && i < next.n; i++) {
        const Thing *t = &next.at[i];
        uint8_t b[THING_N];
        if (t->kind == GOAL || t->slot >= (int)ENTITY_SLOTS) continue;
        asked = 1;
        if (mem_read(base + ENTITIES + ENTITY_N * (uint32_t)t->slot, b, sizeof b) && stands(t, b)) return 1;
    }
    return asked ? 0 : -1;
}
static void enter_act(const SceneEntry *e) {
    char stage[80], scene[80], tiles[80], encore[80];
    size_t nstage = 0, nscene = 0;
    int picture = 0;
    snprintf(stage, sizeof stage, "Data/Stages/%s/StageConfig.bin", e->folder);
    snprintf(scene, sizeof scene, "Data/Stages/%s/Scene%s.bin", e->folder, e->id);
    snprintf(tiles, sizeof tiles, "Data/Stages/%s/16x16Tiles.gif", e->folder);
    /* Mirage Saloon has one for each act */
    snprintf(encore, sizeof encore, "Data/Palettes/Encore%s%s.act", e->folder, strcmp(e->folder, "MSZ") ? "" : e->id[0] == '1' ? "1" : "2");
    uint8_t *a = pack_get(stage, &nstage), *b = pack_get(scene, &nscene);
    have_act = a && b && read_act(&config, a, nstage, b, nscene, e->filter, &act);
    free(a), free(b);
    memset(mark, 0, sizeof mark), memset(wrong, 0, sizeof wrong);
    was_open = 0;
    if (have_act) {
        const char *const parts[][2] = {
            { "game.bin", "Data/Game/GameConfig.bin" }, { "stage.bin", stage }, { "scene.bin", scene }, { "tiles.gif", tiles },
            { e->category == ENCORE ? "encore.act" : NULL, encore }, { NULL, NULL },
        };
        picture = bundle("act.bin", ++number, parts);
        if (!picture && e->category == ENCORE) {
            const char *const plain[][2] = { { parts[0][0], parts[0][1] }, { parts[1][0], parts[1][1] }, { parts[2][0], parts[2][1] }, { parts[3][0], parts[3][1] }, { NULL, NULL } };
            picture = bundle("act.bin", ++number, plain);
        }
    } else plat_log("act: %s and %s could not be read", stage, scene);
    plat_log("act: %s %s (%s %s, filter %u), %d by %d tiles, %d things, picture %s", e->zone, e->act, e->folder, e->id, e->filter, act.w, act.h, act.n, picture ? "written" : "missing");
    Buf m = begin();
    put(&m, "\"active\":true,\"visit\":%u,\"key\":\"%s-%s%s\",\"zone\":", ++visit, e->folder, e->id, e->category == ENCORE ? "-encore" : "");
    put_text(&m, e->zone);
    if (e->act[0]) put(&m, ",\"act\":"), put_text(&m, e->act);
    put(&m, ",\"encore\":%s", e->category == ENCORE ? "true" : "false");
    if (have_act) {
        put(&m, ",\"width\":%d,\"height\":%d", act.w * 16, act.h * 16);
        things(&m, RING, "rings"), things(&m, POST, "posts"), things(&m, GOAL, "goals");
    }
    if (picture) put(&m, ",\"file\":%u", number);
    set(ACT, &m);
    forget(MARKS), forget(PLAYER), forget(AT);
    proven = 0;
}

/* What became of the act's giant rings and star posts. */
static int look_marks(void) {
    int rings = 0, off = 0, known = 0, n = 0;
    for (int i = 0; i < act.n; i++) {
        const Thing *t = &act.at[i];
        uint8_t e[THING_N];
        if (t->kind == GOAL || (t->kind == RING && t->id <= 0)) continue;
        rings += t->kind == RING;
        if (t->slot >= (int)ENTITY_SLOTS) continue;
        if (!mem_read(base + ENTITIES + ENTITY_N * (uint32_t)t->slot, e, sizeof e)) return 0;
        int here = stands(t, e);
        if (here && t->kind == RING) mark[i] = g32(e + RING_ON) ? OPEN : USED;
        else if (here) mark[i] = e[POST_HIT] ? PASSED : OPEN;
        else if (t->kind == RING && mark[i] == OPEN && !g16(e + CLASS_ID)) mark[i] = USED; /* it was there: a ring is gone once it was entered */
        else if (mark[i] == UNKNOWN && !wrong[i]++)
            plat_log("not where it should be: %s %d, slot %d: class %u at %d,%d", t->kind == RING ? "ring" : "post", t->id, t->slot, g16(e + CLASS_ID),
                     (int32_t)g32(e + POS_X) >> 16, (int32_t)g32(e + POS_Y) >> 16);
    }
    for (int i = 0; i < act.n; i++) if (act.at[i].kind == RING && act.at[i].id > 0) known += mark[i] != UNKNOWN, off += mark[i] == USED, was_open |= mark[i] == OPEN;
    int all_off = rings && off == rings;
    Buf b = begin();
    put(&b, "\"visit\":%u", visit);
    if (all_off && !was_open && saved_rings == 0) put(&b, ",\"closed\":true"); /* Time Attack: off, though none was used */
    else if (known == rings && (!all_off || was_open || saved_rings > 0)) {
        put(&b, ",\"used\":[");
        for (int i = 0; i < act.n; i++) if (act.at[i].kind == RING && mark[i] == USED) put(&b, "%s%d", n++ ? "," : "", act.at[i].id);
        put(&b, "]");
    }
    put(&b, ",\"passed\":[");
    n = 0;
    for (int i = 0; i < act.n; i++) if (act.at[i].kind == POST && mark[i] == PASSED) put(&b, "%s[%d,%d]", n++ ? "," : "", act.at[i].x >> 16, act.at[i].y >> 16);
    put(&b, "]");
    set(MARKS, &b);
    return 1;
}

/* Since when something is not as it should be; 0: it is. For the list, 1: that was said. */
static uint32_t odd_since, odd, no_save;
static int look_player(const SceneEntry *e, int running, uint32_t now) {
    static int32_t at_x, at_y;
    uint8_t p[PLAYER_N];
    if (!mem_read(base + ENTITIES, p, sizeof p)) return 0;
    uint32_t who = g32(p + P_WHO), rings = g32(p + P_RINGS), lives = g32(p + P_LIVES), score = g32(p + P_SCORE);
    if (!g16(p + CLASS_ID) || !who || who > 16 || who & (who - 1) || rings > 999 || lives > 99 || score > 99999999u) {
        if (!running || !odd_since) odd_since = now | 1; /* he comes into the act a moment after it was loaded */
        else if (now - odd_since > COMES_MS && !proven) {
            if (step[SCENE_S] != 2) plat_log("player: class %u, character %u, rings %u, lives %u, score %u", g16(p + CLASS_ID), who, rings, lives, score);
            step_to(SCENE_S, 2, "the player is not where he should be");
        }
        return 1;
    }
    odd_since = 0, proven = 1;
    step_to(SCENE_S, 1, NULL);
    uint32_t ring_life = g32(p + P_RINGS_LIFE), score_life = g32(p + P_SCORE_LIFE);
    Buf b = begin();
    put(&b, "\"who\":%u,\"rings\":%u", who, rings);
    if (e->category != ENCORE) { /* there lives are partners, and none are won */
        put(&b, ",\"lives\":%u", lives);
        if (ring_life > rings && ring_life <= 300) put(&b, ",\"ringsToLife\":%u", ring_life - rings);
        if (score_life > score && score_life - score <= 50000) put(&b, ",\"pointsToLife\":%u", score_life - score);
    }
    set(PLAYER, &b);
    if (running) {
        static uint32_t told;
        int32_t x = (int32_t)g32(p + POS_X) >> 16, y = (int32_t)g32(p + POS_Y) >> 16;
        int32_t vx = x == at_x ? 0 : (int32_t)g32(p + VEL_X), vy = y == at_y ? 0 : (int32_t)g32(p + VEL_Y); /* running against a wall */
        at_x = x, at_y = y;
        b = begin();
        put(&b, "\"visit\":%u,\"x\":%d,\"y\":%d,\"vx\":%d,\"vy\":%d", visit, x, y, (int)((int64_t)vx * 60 >> 16), (int)((int64_t)vy * 60 >> 16));
        set(AT, &b);
        if (now - told >= AT_MS && topic[AT].dirty) told = now, topic[AT].sent = 0; /* oftener than the half second of the others */
    }
    return 1;
}

/* ------------------------------------------------------------------ the save */
static int look_save(void) {
    static int told_odd;
    uint32_t p;
    uint8_t s[SAVE_N];
    if (!mem_u32(base + SAVE_GAME, &p) || !p || p & 3 || !mem_u32(p + SAVE_PTR, &p) || !p || p & 3 || !mem_read(p + SAVE_AT, s, sizeof s)) return 0;
    uint32_t em = g32(s + S_EMERALDS), more = g32(s + S_CONTINUES);
    if (g32(s + S_STATE) > 3 || g32(s + S_WHO) > 0xFFFF || g32(s + S_LIVES) > 99 || em > 0x7F || more > 99) {
        if (!told_odd++) plat_log("save: odd values, state %u, emeralds %x, continues %u", g32(s + S_STATE), em, more);
        return 0;
    }
    saved_rings = g32(s + S_USED_RINGS) ? 1 : 0;
    Buf b = begin();
    put(&b, "\"emeralds\":[");
    for (int k = 0, n = 0; k < 7; k++) if (em >> k & 1) put(&b, "%s%d", n++ ? "," : "", k);
    put(&b, "],\"continues\":%u", more);
    set(SAVE_T, &b);
    step_to(SAVE_S, 1, NULL);
    return 1;
}

/* ------------------------------------------------------------------ one look */
/* 0: the game could not be read. 1: it was. 2: it was no turn for a whole look, and what was read says little. */
static int loaded; /* the game was seen loading since the scene that is told */
static int missed; /* nobody looked for a while: a loading may have been missed */
static int look(void) {
    static uint32_t at_at, marks_at, save_at, left_at, came_at;
    uint8_t s[SCENE_N], e[ENTRY_N];
    uint32_t now = plat_ms();
    if (!mem_read(base + SCENE, s, sizeof s)) return 0;
    if (!(s[SCENE_STATE] & 3)) loaded = 1; /* looked at every time, it may be short */
    if (now - at_at < AT_MS) return 2;
    at_at = now;
    uint32_t list = g32(s + SCENE_LIST), p = g16(s + SCENE_POS), state = s[SCENE_STATE] & 3;
    if (!list) { status("starting"); return 1; }
    if (files != 1) return 1;
    if (p >= (uint32_t)config.n || list & 3 || !mem_read(list + ENTRY_N * p, e, sizeof e)) memset(e, 0, sizeof e);
    const SceneEntry *c = &config.at[p < (uint32_t)config.n ? p : 0];
    if (strncmp((char *)e + ENTRY_FOLDER, c->folder, 16) || strncmp((char *)e + ENTRY_ID, c->id, 4) || e[ENTRY_FILTER] != c->filter || !c->folder[0]) {
        seen_pos = -1;
        if (!odd) odd = now | 2;
        else if (odd != 1 && (int32_t)(now - odd) > (int32_t)COMES_MS) {
            odd = 1;
            plat_log("scene: list %x, entry %u, not the one of Data.rsdk", list, p);
            step_to(SCENE_S, 2, "the scene list in memory is not the one of Data.rsdk");
            no_act(), pos = -1, status("other");
        }
        return 1;
    }
    odd = 0;
    int same = seen_pos == (int)p, fresh = pos != (int)p;
    seen_pos = (int)p;
    if (!state) { marks_at = now; return 1; } /* loading: the last screen stays, and the rings are given a moment to come */
    if (!same) { left_at = now; return 1; }
    /* The next scene is named while the player still runs through this one: until it is loaded, this one stays. Where he is
     * is not told meanwhile, should the loading have been missed. */
    int is_act = c->category == MANIA || c->category == ENCORE;
    if (fresh && pos >= 0 && !loaded) {
        int there = 0;
        if (is_act) {
            if (now - came_at < MARKS_MS) return 1;
            came_at = now, there = came(c);
        }
        if (there < 1 && now - left_at < (is_act && !(missed && there < 0) ? OUTRO_MS : LEAVE_MS)) return 1;
    }
    if (!fresh) loaded = missed = 0;
    if (fresh) {
        pos = (int)p, loaded = missed = 0;
        if (is_act) enter_act(c); else no_act();
        odd_since = 0;
        save_at = now - MARKS_MS, marks_at = 0;
    }
    status(is_act ? "act" : c->category == SPECIAL ? "special" : c->category == SPHERES || c->category == PINBALL ? "bonus" : c->category == PRESENTATION ? "menu" : "other");
    if (!is_act) step_to(SCENE_S, 1, NULL);
    if (now - save_at >= MARKS_MS) {
        save_at = now;
        if (look_save()) no_save = 0;
        else {
            saved_rings = -1;
            if (!is_act) no_save = 0; /* a menu may have none yet */
            else if (!no_save) no_save = now | 1;
            else if (now - no_save > COMES_MS) step_to(SAVE_S, 2, "the save is not where it should be"), forget(SAVE_T);
        }
    }
    if (!is_act) return 1;
    if (!look_player(c, state == 1, now)) return 0;
    if (have_act && proven && now - marks_at >= MARKS_MS) {
        marks_at = now;
        if (!look_marks()) return 0;
    }
    return 1;
}

/* ------------------------------------------------------------------ finding the game */
static void clean(void) {
    no_act();
    forget(SAVE_T);
    pos = seen_pos = -1, saved_rings = -1, loaded = missed = 0;
    odd_since = odd = no_save = 0;
}
/* The game's version is told once it is known to be the right one. */
static void hello(int known) {
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\"%s", known ? ",\"game\":\"" BUILD_NAME "\"" : "");
    if (art_number) put(&b, ",\"art\":%u", art_number);
    set(HELLO, &b);
}
static void new_session(void) {
    clean();
    session_new();
    hello(0);
    steps_clear();
    if (files) step_to(FILES, files, "Data.rsdk could not be read");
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
        if (!was) slow_from_now(), missed = 1, seen_pos = -1;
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
                    if (size != EXE_SIZE || stamp != EXE_STAMP) {
                        char why[80];
                        snprintf(why, sizeof why, "made for " BUILD_NAME "; this one is %08x, %x bytes", stamp, size);
                        over = 1;
                        step_to(BUILD, 2, why);
                        status("unsupported");
                    } else {
                        step_to(BUILD, 1, NULL);
                        if (files != 1) open_files();
                        hello(1);
                        if (files != 1) over = 1, stop("Data.rsdk could not be read");
                    }
                    slow_from_now();
                }
            }
        } else if (live && !over && (int32_t)(now - next) >= 0) {
            next = now + TICK_MS;
            int got = look();
            if (got == 1) fails = 0;
            else if (!got && ++fails >= 15 && plat_alive()) over = 1, stop("the game's memory could not be read");
            const char *why = over ? NULL : too_slow_look();
            if (why) over = 1, stop(why);
            if (rate_look(30000)) steps();
        }
        flush(link == 2);
        plat_sleep(25);
    }
}
