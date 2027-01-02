/* Reads Session from outside and tells the page what it read. It only ever reads. Every look starts from the game instance,
 * so nothing is followed that a change of level may have thrown away. fields.h says what is read, ue4.c finds it. The level is
 * read by things.c and shapes.c, the missions and the tricks of others by work.c, a little at every look. */
#include "fields.h"
#include "shapes.h"
#include "texts.h"
#include "things.h"
#include "ue4.h"
#include "way.h"
#include "work.h"
#include <math.h>
#include <stdio.h>
#include <string.h>
#include <strings.h>

#define EXPORTER "0.3.1"
#ifndef SETTLE_MS
#define SETTLE_MS 15000u  /* the game's start is left alone */
#endif
#ifndef LOOK_MS
#define LOOK_MS 90u
#endif
#define SPARE_MS 75u       /* while there is much to read or reading is slow, that gets its turns so often */
#define RARE_MS 200u       /* and the skater is looked at only so often */
#define CHECK_MS 1000u     /* whether he still is who is played */
#ifndef AGAIN_MS
#define AGAIN_MS 10000u   /* what was not found is looked for again after this long */
#endif
#define AGAIN_MOST 5
#ifndef GONE_MS
#define GONE_MS 3000u     /* no skater for this long: the menu, or a loading screen */
#endif

#ifndef LOOK_READS
#define LOOK_READS 40u     /* in one look for all that is not the skater */
#endif
#ifndef CALLS_MOST
#define CALLS_MOST 400     /* in half a second. Waiting for it counts as reading, so the looks stay well below */
#endif
#ifndef LOOK_TIME
#define LOOK_TIME 4u
#endif
#ifndef BUSY_PERCENT
#define BUSY_PERCENT 5u    /* of the time, all reads of the helper together: then all but the skater waits. It stops for good at 10 */
#endif
#define DEBT_MOST 25000u   /* hundredths of a ms: after five seconds of less it goes on, however slow it was before */
#define TABLES_MS 40u      /* so often a large piece of the program is read, and */
#define SEARCH_MS 60u      /* so often a few objects are looked at, while the game instance is not found */
#define LINE_ROOM 450000u  /* bytes of a message: a line over the link's limit is not sent at all */

enum { HELLO, STEPS, STATUS, LEVELS_, PLACE, WAY, TASKS, DONE, TRICKS, THINGS, SHAPES, NTOPICS };
enum { ATTACHED, TABLES, GAME, SKATER, MAP, MISSIONS, SPOTS };

const Helper *helper(void) {
    static const char *const watch[] = { STARTER_NAME, EXE_NAME, NULL };
    static const char *const topics[] = { "hello", "steps", "status", "levels", "place", "way", "tasks", "done", "tricks", "things", "shapes", NULL };
    static const char *const names[] = { "attached", "tables", "game", "skater", "map", "tasks", "spots", NULL };
    static const Helper h = {
        .title = "Session: Skate Sim", .version = EXPORTER, .starter = STARTER_NAME, .game = EXE_NAME, .watch = watch,
        .linger_ms = 5000, .log = "SESSIONDS.log", .port = 27502,
        .topics = topics, .steps = names, .steps_topic = STEPS, .calls = CALLS_MOST, .bytes = 1000000, .top = TOP_64,
    };
    return &h;
}

#define NEED(call) do { int r_ = (call); if (r_ != SHOW) return r_; } while (0)

static int known_build, stopped;
static const char *stage;
static uint32_t waits;     /* percent of the time in which there was something to read, and it had to wait */
static void status(const char *now) {
    if (stage != now) plat_log("status: %s", now);
    stage = now;
    Buf b = begin();
    put(&b, "\"stage\":\"%s\"", now);
    if (waits) put(&b, ",\"waits\":%u", waits);
    set(STATUS, &b);
}
static void stop(const char *why, const char *as) {
    stopped = 1;
    plat_log("stopped reading: %s", why);
    forget(PLACE), forget(WAY);
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps(), status(as);
}

/* ------------------------------------------------------------------ what the page gets */
static char run[24];       /* of this start of the game: the points of the way are counted in it */
static char level_now[64]; /* the name of the level he is in */
static const char *const word[] = { "waiting", "reading", "done", "off" };

static void without_end(char *s) {
    size_t n = strlen(s), e = strlen("_Persistent");
    while (n && s[n - 1] == ' ') s[--n] = 0;
    if (n > e && !strcasecmp(s + n - e, "_Persistent")) s[n - e] = 0;
}
static void put_some(Buf *b, const char *name, const char *s) { if (s[0]) put(b, ",\"%s\":", name), put_text(b, s); }
static void put_level(Buf *b, const char *s) {
    char l[64];
    snprintf(l, sizeof l, "%s", s), without_end(l), put_some(b, "level", l);
}
static void tell_tasks(void) {
    Buf b = begin();
    put(&b, "\"state\":\"%s\"", word[missions_state]);
    if (missions_note) put_some(&b, "note", missions_note);
    if (work_other_save()) put(&b, ",\"saves\":true");
    put(&b, ",\"list\":[");
    for (int i = 0; i < nmissions && b.n < LINE_ROOM; i++) {
        const Mission *m = &missions[i];
        put(&b, "%s{\"id\":", i ? "," : ""), put_text(&b, m->id);
        put_some(&b, "title", m->title), put_some(&b, "text", m->about), put_level(&b, m->level[0] ? m->level : m->target);
        if (m->tracked) put(&b, ",\"tracked\":true");
        put(&b, ",\"steps\":[");
        for (int k = 0; k < m->nsteps; k++) {
            const Stage *s = &m->step[k];
            put(&b, "%s{\"done\":%s", k ? "," : "", m->done >> k & 1 ? "true" : "false");
            if (k == m->at) put(&b, ",\"now\":true");
            put_some(&b, "text", s->about), put_level(&b, s->level), put_some(&b, "giver", s->giver), put_some(&b, "node", s->node);
            put_some(&b, "from", s->place[0]), put_some(&b, "to", s->place[1]);
            put(&b, "}");
        }
        put(&b, "]}");
    }
    put(&b, "]");
    if (chances_known && level_now[0]) { /* until then the page marks whoever could have one */
        put(&b, ",\"offers\":[");
        for (int i = 0; i < nchances && b.n < LINE_ROOM; i++) {
            const Chance *c = &chances[i];
            put(&b, "%s{\"id\":", i ? "," : ""), put_text(&b, c->id), put_some(&b, "giver", c->giver);
            put_some(&b, "title", c->title), put_some(&b, "text", c->about), put_level(&b, c->level), put(&b, "}");
        }
        put(&b, "]");
    }
    set(TASKS, &b);
    if (missions_state == WORK_DONE || missions_state == WORK_OFF) step_to(MISSIONS, missions_note ? 2 : 1, missions_note);
}
static void tell_spots(void) {
    Buf b = begin();
    put(&b, "\"state\":\"%s\"", word[kept_state]);
    if (kept_note) put_some(&b, "note", kept_note);
    put(&b, ",\"list\":[");
    for (int i = 0, n = 0; i < nkept; i++) if (kept[i].done && kept[i].id[0]) put(&b, "%s", n++ ? "," : ""), put_text(&b, kept[i].id);
    put(&b, "]");
    set(DONE, &b);

    /* only those the profile has can be done, and for a line only the profile says where it goes */
    int state = classics_state == WORK_DONE && kept_state <= WORK_READING && !kept_once ? WORK_READING : classics_state, known = kept_state == WORK_DONE && nkept;
    if (kept_once && kept_state != WORK_DONE && topic[TRICKS].body) return; /* read again: what the page has is right until then */
    b = begin();
    put(&b, "\"state\":\"%s\"", word[state]);
    if (classics_note) put_some(&b, "note", classics_note);
    put(&b, ",\"list\":[");
    for (int i = 0, n = 0; i < nclassics && classics_listed && (state == WORK_DONE || state == WORK_READING) && b.n < LINE_ROOM; i++) {
        const Classic *c = &classics[i];
        const Kept *k = NULL;
        for (int j = 0; j < nkept && !k; j++) if (!strcmp(kept[j].id, c->id)) k = &kept[j];
        if (known && !k) continue;
        put(&b, "%s{\"id\":", n++ ? "," : ""), put_text(&b, c->id);
        put_level(&b, c->level), put_some(&b, "title", c->title), put_some(&b, "text", c->about);
        int of = c->nroute ? c->nroute : k ? k->nroute : 0;
        for (int j = 0; j < of; j++) {
            const char (*at)[48] = c->nroute ? c->route[j] : k->route[j];
            put(&b, "%s[", j ? "," : ",\"route\":["), put_text(&b, at[0]), put(&b, ","), put_text(&b, at[1]), put(&b, "]");
        }
        put(&b, of ? "]}" : "}");
    }
    put(&b, "]");
    set(TRICKS, &b);
    const char *why = kept_state == WORK_OFF ? kept_note : classics_note;
    if (why) step_to(SPOTS, 2, why);
    else if (state == WORK_DONE) step_to(SPOTS, 1, NULL);
}

/* The last points, each with how he was there: 0 riding, 1 in the air, 2 bailing, 3 on foot, and another 1 when it does not follow */
static void tell_way(void) {
    Buf b = begin();
    put(&b, "\"run\":\"%s\",\"level\":", run), put_text(&b, level_now);
    put(&b, ",\"n\":%u,\"at\":[%d,%d,%d]", way_n, way_at[0], way_at[1], way_at[2]);
    if (way_dir >= 0) put(&b, ",\"dir\":%d", way_dir);
    put(&b, ",\"points\":[");
    for (int i = 0; i < nway; i++) put(&b, "%s[%d,%d,%d,%d%s]", i ? "," : "", way[i].at[0], way[i].at[1], way[i].at[2], way[i].how, way[i].cut ? ",1" : "");
    put(&b, "]");
    set(WAY, &b);
}
static struct { char tag[64], name[120]; } stop_here[STOPS_MOST]; /* the stops of this level, by the tag of their place */
static int nstops;
static const char *thing_name(const Thing *t) {
    if (t->kind != WAY_OUT) return t->name;
    for (int i = 0; i < nstops; i++) if (!strcmp(stop_here[i].tag, t->name)) return stop_here[i].name;
    return ""; /* a way to other levels all the same */
}
static void tell_things(void) {
    static const char *const kind[NTHINGS] = { "rail", "ledge", "challenge", "way", "shop", "quest" };
    int there = things_state == THINGS_DONE || things_partly, i = 0;
    Buf b = begin();
    put(&b, "\"level\":"), put_text(&b, level_now);
    put(&b, ",\"state\":\"%s\"", word[things_state]);
    if (things_note) put(&b, ",\"note\":\"%s\"", things_note);
    put(&b, ",\"list\":[");
    for (; i < nthings && there && b.n < LINE_ROOM; i++) {
        put(&b, "%s{\"kind\":\"%s\",\"points\":[", i ? "," : "", kind[things[i].kind]);
        for (uint32_t k = 0; k < things[i].n; k++) {
            const int32_t *p = knots[things[i].from + k];
            put(&b, "%s%d,%d,%d", k ? "," : "", p[0], p[1], p[2]);
        }
        put(&b, "]");
        put_some(&b, "name", thing_name(&things[i]));
        put(&b, "}");
    }
    put(&b, "]");
    if (things_full || (there && i < nthings)) put(&b, ",\"more\":true");
    set(THINGS, &b);

    int state = shapes_note ? THINGS_OFF : things_state;
    b = begin();
    put(&b, "\"level\":"), put_text(&b, level_now);
    put(&b, ",\"state\":\"%s\"", word[state]);
    if (shapes_note) put(&b, ",\"note\":\"%s\"", shapes_note);
    if (state == THINGS_DONE || (state == THINGS_READING && things_partly)) {
        put(&b, ",");
        int n = boxes_put(&b);
        if (boxes_full || boxes_cut) put(&b, ",\"more\":true");
        plat_log("the map: %d of %d shapes, %u KB", n, nboxes, (unsigned)(b.n >> 10));
    } else put(&b, ",\"boxes\":[],\"green\":[]");
    set(SHAPES, &b);
    if (state == THINGS_DONE) step_to(MAP, 1, NULL);
    if (state == THINGS_OFF) step_to(MAP, 2, shapes_note);
}

/* ------------------------------------------------------------------ where he skates */
/* One of the game's lists, which it holds as a thing of this class: how many rows, or -1 */
static int listed(uint64_t where, const char *cls, uint32_t list, int most, uint64_t *at) {
    uint8_t b[16];
    uint64_t p;
    return mem_read(where, b, 8) && ue_is(p = g64(b), cls) && mem_read(p + list, b, 16) ? ue_list(b, (uint32_t)most, at) : -1;
}
static uint32_t place_at;  /* when the names are asked for again: some are not there yet. 0: all are */
static void tell_place(uint64_t inst, const char *level, uint32_t now) {
    static uint8_t maps[MAPS_MOST * MAP_ROW], rows[STOPS_MOST * STOP_ROW];
    char s[64], name[200] = "", called[200];
    uint64_t at;
    int n = listed(inst + MAPS_AT, MAPS_CLASS, MAPS_LIST, MAPS_MOST, &at), waits = 0;
    Buf t = begin();
    put(&t, "\"list\":[");
    if (n > 0 && mem_read(at, maps, (uint32_t)n * MAP_ROW))
        for (int i = 0, k = 0; i < n; i++) {
            if (!ue_name(maps + i * MAP_ROW, s)) continue;
            without_end(s);
            int r = texts_get(maps + i * MAP_ROW + MAP_LABEL, called, sizeof called);
            waits |= r == WAIT;
            if (r != SHOW) continue;
            if (!name[0] && !strcasecmp(s, level)) memcpy(name, called, sizeof name);
            put(&t, "%s{\"level\":", k++ ? "," : ""), put_text(&t, s), put(&t, ",\"name\":"), put_text(&t, called), put(&t, "}");
        }
    put(&t, "]");
    set(LEVELS_, &t);
    int stops = listed(inst + STOPS_AT, STOPS_CLASS, STOPS_LIST, STOPS_MOST, &at), here = 0;
    nstops = 0;
    if (stops > 0 && mem_read(at, rows, (uint32_t)stops * STOP_ROW)) {
        char only[200] = "";
        for (int i = 0; i < stops; i++) {
            if (!ue_name(rows + i * STOP_ROW + STOP_LEVEL, s)) continue;
            without_end(s);
            if (strcasecmp(s, level)) continue;
            waits |= texts_get(rows + i * STOP_ROW + STOP_NAME, called, sizeof called) == WAIT;
            if (!here++) memcpy(only, called, sizeof only);
            if (!ue_name(rows + i * STOP_ROW + STOP_ID, stop_here[nstops].tag)) continue;
            snprintf(stop_here[nstops].name, sizeof stop_here->name, "%.*s", 119, called), nstops++;
        }
        if (!name[0] && here == 1) memcpy(name, only, sizeof name); /* a level with one stop is called like it */
    }
    if (!place_at) plat_log("the game's lists: %d maps, %d stops, %d of them here", n, stops, here), plat_log("level: %s, called %s", level, name[0] ? name : waits ? "what is still looked up" : "nothing in the lists");
    place_at = waits ? now + 3000 : 0;
    if (waits && !place_at) place_at = 1;
    t = begin();
    put(&t, "\"level\":"), put_text(&t, level);
    put_some(&t, "name", name);
    set(PLACE, &t);
}

/* ------------------------------------------------------------------ one look at the game */
static uint64_t inst, level_was, pawn_was;
static uint64_t played, root_was, world_was;    /* the pawn as it was at the last check, its place, and the world of its level */
static uint32_t unmet, bads, again_at, agains, checked_at, looked_at;  /* unmet: since when there is no skater */
static int there;          /* he is in a level whose name is known: the rest can be read */

static int first_player(uint64_t *pawn) {
    uint8_t o[0x400], p[8];
    uint64_t at, control;
    NEED(ue_object(INSTANCE, inst, o, sizeof o));
    if (ue_list(AT(o, PLAYERS), 4, &at) < 1 || !mem_read(at, p, 8)) return FAILED;
    NEED(ue_object(LOCAL, g64(p), o, sizeof o));
    if (!ue_ptr(control = PTR(o, CONTROLLER))) return FAILED;
    NEED(ue_object(CONTROL, control, o, sizeof o));
    return ue_ptr(*pawn = PTR(o, PAWN)) ? SHOW : FAILED;
}
/* How fast, from where he was in the last 0.4 s: the game tells its own speed only while he is in the air */
static void pace(const Look *l, float v[3]) {
    static struct { uint32_t ms; float at[3]; } was[16];
    static int n;
    static float speed;
    float way = 0;
    if (n) for (int i = 0; i < 3; i++) way += (l->at[i] - was[n - 1].at[i]) * (l->at[i] - was[n - 1].at[i]);
    if (n && (l->ms - was[n - 1].ms > 1000 || !(sqrtf(way) <= JUMP_CM + speed * 2 * (float)(l->ms - was[n - 1].ms) / 1000))) n = 0;
    int from = n == 16;
    while (from < n && l->ms - was[from].ms > 400) from++;
    memmove(was, was + from, sizeof *was * (size_t)(n -= from));
    was[n].ms = l->ms, memcpy(was[n++].at, l->at, sizeof l->at);
    float past = (float)(l->ms - was[0].ms) / 1000, x = l->at[0] - was[0].at[0], y = l->at[1] - was[0].at[1];
    speed = past >= 0.15f ? hypotf(x, y) / past : 0;
    if (speed > hypotf(v[0], v[1])) v[0] = x / past, v[1] = y / past;
}
/* Three reads: him, his place, and how he moves */
static int skater_look(uint64_t pawn, Look *l, uint64_t *level, uint64_t *root, float v[3]) {
    static uint8_t o[0x1000];
    uint64_t move;
    NEED(ue_both(CHARACTER, ACTOR, pawn, o, sizeof o));
    move = PTR(o, MOVEMENT), *level = g64(o + OBJ_OUTER), *root = PTR(o, ROOT);
    NEED(ue_object(SCENE, *root, o, sizeof o));
    for (int i = 0; i < 3; i++) l->at[i] = ue_float(AT(o, LOCATION) + 4 * i);
    NEED(ue_both(MOVER, WALKER, move, o, sizeof o));
    for (int i = 0; i < 3; i++) v[i] = ue_float(AT(o, VELOCITY) + 4 * i);
    if (isfinite(l->at[0] + l->at[1] + l->at[2])) pace(l, v);
    l->speed = sqrtf(v[0] * v[0] + v[1] * v[1]);
    if (!isfinite(l->speed) || l->speed > 20000 || !isfinite(l->at[0] + l->at[1] + l->at[2])) return FAILED;
    int mode = AT(o, MODE)[0], custom = AT(o, CUSTOM)[0];
    l->doing = mode != MODE_CUSTOM ? FOOT : custom == RIDING || custom == MOUNTING ? RIDE : custom == IN_AIR ? AIR : custom == BAILING ? BAIL : custom == REPLAYING ? REPLAY : FOOT;
    static int was = -1, told;
    if (was != (mode << 8 | custom) && told < 300) told++, plat_log("mode: %d/%d", mode, custom);
    was = mode << 8 | custom;
    static uint32_t spoke;
    if (probe_on && l->ms - spoke >= 500) spoke = l->ms, plat_log("probe: at %.0f %.0f %.0f, velocity %.0f %.0f %.0f", l->at[0], l->at[1], l->at[2], v[0], v[1], v[2]);
    return SHOW;
}
/* The level of the skater is in its world, whose name is that of the level's file */
static int level_look(uint64_t pawn, uint64_t level, uint32_t now) { /* 0: not known yet */
    char s[64];
    uint8_t w[8];
    if (level != level_was || !world_was || checked_at == now) world_was = mem_read(level + OBJ_OUTER, w, 8) ? g64(w) : 0;
    if (!ue_name_of(world_was, s)) return world_was = 0;
    without_end(s);
    int other = strcmp(s, level_now) != 0; /* another level can lie where the last one was */
    if (level != level_was || other) things_clear(now), work_level(), forget(THINGS), forget(SHAPES), step_to(MAP, 0, NULL);
    if (other) way_clear(), forget(WAY);
    if (level != level_was || pawn != pawn_was) way_cut();
    int news = other || !topic[PLACE].body;
    if (news) strcpy(level_now, s), place_at = 0, tell_place(inst, s, now);
    if (other && topic[TASKS].body) tell_tasks(); /* who has what here is not known yet */
    if (!news && place_at && (int32_t)(now - place_at) >= 0) {
        tell_place(inst, s, now);
        if (!place_at && things_state == THINGS_DONE) tell_things();
    }
    level_was = level, pawn_was = pawn;
    return 1;
}
static void nobody(uint32_t now) {
    played = 0, there = 0;
    if (!unmet) unmet = now ? now : 1;
    if (now - unmet < GONE_MS) return;
    static uint32_t forgot;
    if (now - forgot >= GONE_MS) ue_forget(), forgot = now; /* what was read while the game was still loading may be something else now */
    if (level_was || stage == NULL || strcmp(stage, "menu")) {
        way_clear(), level_was = pawn_was = 0, level_now[0] = 0;
        forget(PLACE), forget(WAY), forget(THINGS), forget(SHAPES);
        status("menu");
    }
}
/* All reads together get a share of the time. What a slow one took too much is a debt, and until it is paid everything but the
 * skater waits. 1: there is time */
static uint32_t debt, all_ms, settled_at;
static int may_read(uint32_t now) {
    uint32_t passed = now - settled_at, earned = (passed < 5000 ? passed : 5000) * BUSY_PERCENT;
    debt += (ue_ms - all_ms) * 100, debt = debt > earned ? debt - earned : 0;
    if (debt > DEBT_MOST) debt = DEBT_MOST;
    all_ms = ue_ms, settled_at = now;
    return !debt;
}
/* How much of the time what there is to read had to wait: the page says so, as a level then takes long */
static void waiting(uint32_t now, int waited) {
    static uint32_t last, since, had, lost;
    uint32_t passed = now - last;
    last = now;
    if (passed < 1000) had += passed, lost += waited ? passed : 0;
    if (now - since < 10000) return;
    uint32_t share = had >= 3000 ? lost * 10 / had * 10 : 0;
    if ((share >= 50) != (waits >= 50)) plat_log(share >= 50 ? "reading is slow here: the level and the missions wait %u%% of the time" : "reading is as fast as it should be again", share);
    waits = share >= 50 ? share : 0, since = now, had = lost = 0;
}
/* What the skater leaves of the time goes to the level and to the missions, one step of each in turn */
static void spare(uint64_t level, uint64_t root, uint32_t now) {
    Seek seek = { inst, things_quests, things_challenges, things_state >= THINGS_DONE };
    int rich = may_read(now), due = things_due(now), work = work_due(&seek, now);
    if (due || work) waiting(now, !rich);
    if (!rich) return;
    static int turn;
    int news = 0, map = 0;
    uint32_t began = plat_ms(), from = ue_reads;
    while ((due || work) && ue_reads - from < LOOK_READS && plat_ms() - began < LOOK_TIME) {
        if (due && (turn++ & 1 || !work)) map |= things_look(level, root, now);
        else news |= work_look(&seek, now);
        seek = (Seek){ inst, things_quests, things_challenges, things_state >= THINGS_DONE };
        due = things_due(now), work = work_due(&seek, now);
    }
    if (map) tell_things();
    if (news & NEW_MISSIONS) tell_tasks();
    if (news & (NEW_KEPT | NEW_CLASSICS)) tell_spots();
    if (!due && !work) probe_look();
}
static void look(uint32_t now) {
    uint64_t level = 0, root = 0;
    float v[3];
    Look l = { .ms = now };
    int r = SHOW, asked = !played || now - checked_at >= CHECK_MS;
    if (asked) r = first_player(&played), checked_at = now;
    if (r == SHOW) r = skater_look(played, &l, &level, &root, v);
    if (r == FAILED && !asked) { /* another one may be played by now */
        checked_at = now;
        if ((r = first_player(&played)) == SHOW) r = skater_look(played, &l, &level, &root, v);
    }
    if (r == WAIT) { there = 0, played = 0; return; }
    if (r == FAILED) {
        played = 0, there = 0;
        if (ue_bad() && !step[SKATER]) {
            if (++bads >= 3) step_to(SKATER, 2, "the game keeps its values otherwise than expected; see the log"), stop("the game keeps its values otherwise than expected", "unsupported");
            ue_forget();
            return;
        }
        nobody(now);
        return;
    }
    unmet = bads = 0;
    step_to(SKATER, 1, NULL);
    there = level_look(played, level, now), root_was = root;
    status(l.doing == REPLAY ? "replay" : "playing");
    if (!there) { way_cut(); return; }
    if (way_look(&l, v)) tell_way();
}
/* A turn for the skater, when he is due, and one for the rest. When the next is due */
static uint32_t tick(uint32_t now) {
    int busy = debt || (there && things_state <= THINGS_READING);
    if (!there || !busy || now - looked_at >= RARE_MS) looked_at = now, look(now);
    if (there && !stopped) spare(level_was, root_was, now);
    return now + (busy ? SPARE_MS : LOOK_MS);
}
/* The way to the first look, a piece at a time: the tables, then the game instance. When to go on */
static uint32_t search(uint32_t now) {
    if (!may_read(now)) return now + 10;
    if (agains && now - again_at < AGAIN_MS) return now + 50;
    int tables = step[TABLES] == 1, r;
    uint32_t from = ue_reads;
    do r = tables ? ue_instance(&inst) : ue_tables();
    while (tables && r == WAIT && ue_reads - from < LOOK_READS && plat_ms() - now < LOOK_TIME);
    /* never so much that it had to wait for the budget of all reads */
    uint32_t pause = tables ? SEARCH_MS : TABLES_MS, next = now + (pause > (ue_reads - from) * 3 / 2 ? pause : (ue_reads - from) * 3 / 2);
    if (r == WAIT) return next;
    if (r == SHOW) { if (tables) ue_forget(); step_to(tables ? GAME : TABLES, 1, NULL), agains = 0; return next; }
    again_at = now;
    if (!plat_alive() || ++agains < AGAIN_MOST) return next;
    step_to(tables ? GAME : TABLES, 2, tables ? "the game's own start object was not found" : "the game's lists were not found");
    stop(tables ? "the game's own start object was not found" : "the game's lists were not found", known_build ? "stopped" : "unsupported");
    return next;
}

/* ------------------------------------------------------------------ finding the game */
static void new_session(void) {
    for (int i = LEVELS_; i < NTOPICS; i++) forget(i);
    session_new();
    work_clear(), way_clear(), things_clear(plat_ms());
    inst = level_was = pawn_was = played = root_was = world_was = 0, there = 0, waits = 0, unmet = bads = agains = 0, stopped = 0, level_now[0] = 0;
    steps_clear();
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\"");
    set(HELLO, &b);
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    (void)game_dir, (void)own_dir, (void)again;
    uint32_t pid = 0, seen = 0, find = plat_ms(), next = find;
    int live = 0, misses = 0, was = 0;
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
        if (!was) { /* somebody looks again */
            slow_from_now(), ue_forget(), way_cut(), work_pause();
            if (topic[DONE].body) tell_spots();
        }
        was = 1;
        if (live && !plat_alive()) plat_log("game: closed"), plat_close(), live = 0, pid = 0, new_session();
        if (!live && (int32_t)(now - find) >= 0) {
            find = now + 1000;
            uint32_t p = plat_find(EXE_NAME), stamp, size;
            uint64_t base;
            if (p != pid) {
                if (pid) new_session();
                pid = p, seen = now, misses = 0;
                if (p) plat_log("game: it is running");
            }
            if (!pid) status("starting");
            else if (step[ATTACHED] == 2) status("stopped");
            else if (now - seen < SETTLE_MS) status("starting");
            else if (!(base = plat_module(pid, EXE_NAME)) || !plat_open(pid)) {
                if (++misses >= 3) step_to(ATTACHED, 2, "the game could not be opened for reading");
            } else if (!mem_program(base, &stamp, &size)) {
                plat_close();
                if (++misses >= 3) step_to(ATTACHED, 2, "the game's memory could not be read");
            } else {
                known_build = stamp == BUILD_STAMP && size == BUILD_SIZE;
                snprintf(run, sizeof run, "%x-%x", pid, now);
                step_to(ATTACHED, 1, NULL);
                live = 1, next = now, ue_setup(base, size), probe_setup();
                Buf b = begin();
                put(&b, "\"exporter\":\"" EXPORTER "\",\"game\":\"");
                if (known_build) put(&b, BUILD_NAME "\",\"known\":true");
                else put(&b, "%08X\",\"known\":false", stamp);
                set(HELLO, &b);
            }
        }
        if (live && !stopped && (int32_t)(now - next) >= 0) {
            next = inst ? tick(now) : search(now);
            const char *why = stopped ? NULL : too_slow_look();
            if (why) stop(why, "stopped");
        }
        if (rate_look(10000)) steps();
        flush(link == 2);
        plat_sleep(inst ? 15 : 5);
    }
    plat_close();
}
