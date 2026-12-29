/* Reads the running game from outside and tells the page about it. It only ever reads. Blocks are copied and
 * worked on as copies, because every read costs a call. What the page shows and hides is decided there. */
#include "gta_de.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifndef SETTLE_MS
#define SETTLE_MS 15000u     /* the game's start is left alone */
#endif
#define PLAYER_MS 500u
#define BLIPS_MS 1000u
#define COLLECT_MS 3000u
#define MAX_GROUPS 8

#define L (&GAME.at)
static Found found;
static uint64_t base;

const Helper *helper(void) {
    static const char *const topics[] = { "hello", "stage", "files", "player", "status", "blips", "collect", NULL };
    static Helper h;
    if (!h.title)
        h = (Helper){ .title = GAME.title, .version = HELPER_VERSION, .starter = GAME.starter, .game = GAME.exe, .watch = GAME.watch, .late = 1,
                      .linger_ms = 20000, .log = "log.txt", .port = GAME.port, .topics = topics, .calls = 60, .bytes = 120000, .top = TOP_64 };
    return &h;
}

static int has(int f) { return found.at[f] != 0; }
static uint64_t global(int f) { return base + found.at[f]; }

/* ------------------------------------------------------------------ topics */
enum { HELLO, STAGE, FILES, PLAYER, STATUS, BLIPS, COLLECT, NTOPICS }; /* as in helper() */

void reader_busy(void) { int link = link_poll(); if (link) flush(link == 2); }

static char stage_is[16], stage_why[120];
static void stage(const char *at, const char *why) {
    int moved = strcmp(at, stage_is) || strcmp(why ? why : "", stage_why);
    if (moved) plat_log("stage: %s%s%s", at, why ? ": " : "", why ? why : "");
    snprintf(stage_is, sizeof stage_is, "%s", at), snprintf(stage_why, sizeof stage_why, "%s", why ? why : "");
    Buf b = begin();
    put(&b, "\"at\":\"%s\"", at);
    if (why) put(&b, ",\"why\":"), put_text(&b, why);
    if (rate.calls) put(&b, ",\"calls\":%u,\"kb\":%u,\"slowest\":%u", rate.calls, rate.kb, rate.slowest);
    set(STAGE, &b);
}
static void files(void) {
    static const char *const word[] = { "waiting", "ready", "failed" };
    Buf b = begin();
    put(&b, "\"map\":\"%s\",\"art\":\"%s\"", word[MAP.state], word[ART.state]);
    if (MAP.why[0]) put(&b, ",\"mapWhy\":"), put_text(&b, MAP.why);
    if (ART.why[0]) put(&b, ",\"artWhy\":"), put_text(&b, ART.why);
    if (MAP.stamp) put(&b, ",\"stamp\":%u", MAP.stamp);
    set(FILES, &b);
}
/* Blips and collectibles: three failures in a row and it is no longer read; what the page has is taken back. */
static int part_fails[NTOPICS];
static int given_up_on(int f) { return (f == F_RADAR && part_fails[BLIPS] >= 3) || ((f == F_PICKUPS || f == F_TAGS) && part_fails[COLLECT] >= 3); }
static void hello(void) {
    Buf b = begin();
    put(&b, "\"game\":\"%s\",\"helper\":\"" HELPER_VERSION "\"", GAME.id);
    if (found.version[0]) put(&b, ",\"build\":\"%d.%d.%d.%d\"", found.version[0], found.version[1], found.version[2], found.version[3]);
    put(&b, ",\"missing\":[");
    for (int i = 0, n = 0; found.ok && i < F_COUNT; i++) if (GAME.place[i].code && (!has(i) || given_up_on(i))) put(&b, "%s\"%s\"", n++ ? "," : "", FIELD_NAME[i]);
    put(&b, "]");
    set(HELLO, &b);
}

/* ------------------------------------------------------------------ where a thing is */
typedef struct { float x, y, z, heading; int area, turned; } Spot;
static int sane(float x, float y, float z) { return isfinite(x) && isfinite(y) && isfinite(z) && fabsf(x) < 20000 && fabsf(y) < 20000 && fabsf(z) < 20000; }
/* e: a copy of the entity's first n bytes */
static int spot(const uint8_t *e, uint32_t n, Spot *s) {
    uint8_t m[0x60];
    uint64_t matrix = L->entity_matrix >= 0 ? g64(e + L->entity_matrix) : 0;
    memset(s, 0, sizeof *s);
    s->area = L->entity_area >= 0 && (uint32_t)L->entity_area < n ? e[L->entity_area] : -1;
    const uint8_t *pos = e + L->entity_pos, *fwd = L->entity_forward >= 0 ? e + L->entity_forward : NULL;
    if (matrix) {
        if (!mem_read(matrix, m, sizeof m)) return 0;
        pos = m + L->matrix_pos, fwd = m + L->matrix_forward;
    }
    s->x = gf(pos), s->y = gf(pos + 4), s->z = gf(pos + 8);
    if (fwd && isfinite(gf(fwd)) && isfinite(gf(fwd + 4)) && (gf(fwd) != 0 || gf(fwd + 4) != 0)) s->heading = atan2f(gf(fwd), gf(fwd + 4)), s->turned = 1;
    else if (!matrix && L->entity_heading >= 0) s->heading = -gf(e + L->entity_heading), s->turned = isfinite(s->heading);
    return sane(s->x, s->y, s->z);
}
static int degrees(float r) { int d = (int)lroundf(r * 57.29578f) % 360; return d < 0 ? d + 360 : d; } /* 0 north, 90 east */

/* ------------------------------------------------------------------ the player */
#define PED_MAX 0xC00
static uint8_t ped[PED_MAX];
static uint32_t ped_need(void) {
    int far[] = { L->ped_health + 4, L->ped_armour + 4, L->ped_max_health + 4, L->ped_vehicle + 8, L->ped_in_vehicle + 4, L->ped_slot + 1, L->ped_wanted + 8, L->entity_pos + 12, L->ped_weapons + L->weapon_count * L->weapon_size, 0x60 }, n = 0;
    for (size_t i = 0; i < sizeof far / sizeof *far; i++) if (far[i] > n) n = far[i];
    return n > PED_MAX ? PED_MAX : (uint32_t)n;
}
/* Why there is no player, for the log: a wrong layout and a menu look the same from outside. Logged when it
 * changes, and once more with the numbers after half a minute. */
static int nobody(const char *why, unsigned who, uint64_t at, const Spot *s) {
    static const char *was;
    static uint32_t since;
    static int again, lines;
    uint32_t now = plat_ms();
    if (why == was && (again || now - since < 30000)) return 0;
    if (why != was) since = now, again = 0; else again = 1;
    was = why;
    if (lines++ < 60) plat_log("player: %s (player %u, person at %llx, matrix %llx, place %.1f %.1f %.1f)", why, who, (unsigned long long)at,
                               (unsigned long long)(s && L->entity_matrix >= 0 ? g64(ped + L->entity_matrix) : 0), s ? s->x : 0, s ? s->y : 0, s ? s->z : 0);
    return 0;
}
static uint8_t info[0x200]; /* the player's own record: money, what was found */
/* 1: there is a player, 0: not in the world, -1: could not be read */
static int player(void) {
    uint8_t who = 0, w[0x40], t = 0;
    if (!has(F_PLAYERS) || L->player_size <= 0 || L->player_size > (int)sizeof info) return 0;
    if (has(F_FOCUS) && !mem_read(global(F_FOCUS), &who, 1)) return -1;
    if (!mem_read(global(F_PLAYERS) + (uint64_t)(who > 1 ? 0 : who) * (uint32_t)L->player_size, info, (uint32_t)L->player_size)) return -1;
    uint64_t at = g64(info + L->player_ped);
    uint32_t n = ped_need();
    if (!at) return nobody("none yet", who, 0, NULL);
    if (!mem_read(at, ped, n)) return nobody("can't be read", who, at, NULL); /* or being loaded */
    Spot s;
    if (!spot(ped, n, &s)) return nobody("has no sane place", who, at, &s);
    if (s.x == 0 && s.y == 0 && s.z == 0) return nobody("stands at zero", who, at, &s);
    uint64_t car = L->ped_vehicle >= 0 && L->ped_in_vehicle >= 0 && g32(ped + L->ped_in_vehicle) & L->in_vehicle_mask ? g64(ped + L->ped_vehicle) : 0;
    float car_health = NAN;
    if (car) {
        uint8_t e[0x80];
        Spot c;
        if (mem_read(car, e, sizeof e) && spot(e, sizeof e, &c)) s.x = c.x, s.y = c.y, s.z = c.z, s.heading = c.heading, s.turned = c.turned;
        if (L->vehicle_health >= 0 && mem_read(car + (uint32_t)L->vehicle_health, e, 4)) car_health = gf(e);
    }
    uint8_t area[4];
    if (has(F_AREA) && mem_read(global(F_AREA), area, 4)) s.area = g32(area) ? 1 : 0;
    Buf b = begin();
    put(&b, "\"x\":%.1f,\"y\":%.1f,\"z\":%.1f", s.x, s.y, s.z);
    if (s.turned) put(&b, ",\"heading\":%d", degrees(s.heading));
    if (s.area > 0) put(&b, ",\"inside\":true");
    if (car) {
        put(&b, ",\"vehicle\":{");
        if (isfinite(car_health) && car_health >= -5000 && car_health < 20000) put(&b, "\"health\":%d", car_health < 0 ? 0 : (int)car_health);
        put(&b, "}");
    }
    set(PLAYER, &b);

    b = begin();
    int k = 0;
#define NEXT (k++ ? "," : "")
    if (L->ped_health >= 0) { float h = gf(ped + L->ped_health); if (isfinite(h) && h > -1000 && h < 2000) put(&b, "%s\"health\":%d", NEXT, h <= 0 ? 0 : h < 1 ? 1 : (int)h); }
    if (L->ped_armour >= 0) { float h = gf(ped + L->ped_armour); if (isfinite(h) && h > -1 && h < 2000) put(&b, "%s\"armour\":%d", NEXT, h <= 0 ? 0 : (int)h); }
    float most = L->ped_max_health > 0 ? gf(ped + L->ped_max_health) : 0;
    if (isfinite(most) && most >= 1 && most < 2000) put(&b, "%s\"maxHealth\":%d", NEXT, (int)most);
    else if (L->player_max_health > 0 && info[L->player_max_health]) put(&b, "%s\"maxHealth\":%u", NEXT, info[L->player_max_health]);
    if (L->player_max_armour > 0 && info[L->player_max_armour]) put(&b, "%s\"maxArmour\":%u", NEXT, info[L->player_max_armour]);
    if (L->player_money >= 0) put(&b, "%s\"money\":%d", NEXT, (int32_t)g32(info + L->player_money));
    if (L->player_wanted >= 0 || L->ped_wanted) {
        uint64_t p = L->ped_wanted ? g64(ped + L->ped_wanted) : g64(info + L->player_wanted);
        if (mem_read(p + (uint32_t)L->wanted_stars, w, (uint32_t)L->wanted_stars_size)) {
            uint32_t stars = L->wanted_stars_size == 1 ? w[0] : g32(w);
            if (stars <= 6) put(&b, "%s\"wanted\":%u", NEXT, stars);
        }
    }
    if (has(F_HOUR) && has(F_MINUTE) && mem_read(global(F_HOUR), &t, 1) && t < 24 && mem_read(global(F_MINUTE), w, 1) && w[0] < 60) {
        put(&b, "%s\"clock\":{\"h\":%u,\"m\":%u", NEXT, t, w[0]);
        if (has(F_DAY) && mem_read(global(F_DAY), w, 1) && w[0] >= 1 && w[0] <= 7) put(&b, ",\"day\":%u", w[0]);
        put(&b, "}");
    }
    if (has(F_SCRIPT) && has(F_ON_MISSION) && mem_read(global(F_ON_MISSION), w, 4) && g32(w) > 0 && g32(w) < 400000 && mem_read(global(F_SCRIPT) + g32(w), w, 4) && g32(w) <= 1) put(&b, "%s\"mission\":%s", NEXT, g32(w) ? "true" : "false");
    if (L->ped_weapons >= 0) {
        int slot = L->ped_slot >= 0 ? (int8_t)ped[L->ped_slot] : -1, m = 0;
        if (slot >= 0 && slot < L->weapon_count) put(&b, "%s\"slot\":%d", NEXT, slot);
        put(&b, "%s\"weapons\":[", NEXT);
        for (int i = 0; i < L->weapon_count; i++) {
            const uint8_t *g = ped + L->ped_weapons + i * L->weapon_size;
            uint32_t type = g32(g + L->weapon_type), clip = g32(g + L->weapon_clip), all = g32(g + L->weapon_total);
            if (type > 60 || (!type && i)) continue;
            put(&b, "%s{\"slot\":%d,\"type\":%u", m++ ? "," : "", i, type);
            if (clip <= 100000 && all <= 1000000) put(&b, ",\"clip\":%u,\"total\":%u", clip, all);
            put(&b, "}");
        }
        put(&b, "]");
    }
    if (k) set(STATUS, &b);
    return 1;
}

/* ------------------------------------------------------------------ blips */
/* A blip on a person, a car or a thing names it by its place in a pool and a check byte. */
static int followed(int kind, uint32_t handle, Spot *s) {
    static const int field[] = { 0, F_VEHICLE_POOL, F_PED_POOL, F_OBJECT_POOL };
    int size = kind == 1 ? L->vehicle_size : kind == 2 ? L->ped_size : L->object_size;
    uint8_t p[24], e[0x80];
    uint32_t i = handle >> 8;
    if (size <= 0 || !has(field[kind]) || !mem_read(global(field[kind]), p, 8) || !mem_read(g64(p), p, 24)) return 0;
    if (i >= g32(p + 16) || !mem_read(g64(p + 8) + i, e, 1) || e[0] != (handle & 255)) return 0;
    return mem_read(g64(p) + (uint64_t)i * (uint32_t)size, e, sizeof e) && spot(e, sizeof e, s);
}
static int blips(void) {
    static uint8_t all[256 * 0x40];
    if (!has(F_RADAR) || L->blip_size <= 0 || L->blip_count * L->blip_size > (int)sizeof all) return 1;
    if (!mem_read(global(F_RADAR), all, (uint32_t)(L->blip_count * L->blip_size))) return 0;
    Buf b = begin();
    int n = 0, follow = 10;
    put(&b, "\"list\":[");
    for (int i = 0; i < L->blip_count; i++) {
        const uint8_t *p = all + i * L->blip_size;
        uint32_t kind = p[L->blip_kind], display = kind & 3, type = kind >> 2 & 15;
        int way = (kind & L->blip_waypoint) != 0, used = (p[L->blip_flags] & L->blip_used) != 0;
        if (L->blip_type) type = g32(p + L->blip_type), display = p[L->blip_display], way = p[L->blip_mark] == 1, used = p[L->blip_in_use] == 1 && type >= 1 && type <= 15;
        if (!used || !(display & 2)) continue; /* 2 and 3: shown on the map */
        Spot s = { .x = gf(p + L->blip_pos), .y = gf(p + L->blip_pos + 4), .z = gf(p + L->blip_pos + 8) };
        if (type >= 1 && type <= 3 && !way && (!follow || (follow--, !followed((int)type, g32(p + L->blip_entity), &s)))) continue;
        if (!sane(s.x, s.y, s.z) || s.area > 0) continue;
        put(&b, "%s{\"id\":%d,\"x\":%.0f,\"y\":%.0f,\"z\":%.0f,\"icon\":%u,\"kind\":%u,\"colour\":%u%s}", n++ ? "," : "", i, s.x, s.y, s.z,
            p[L->blip_icon], type, g32(p + L->blip_colour), way ? ",\"waypoint\":true" : "");
    }
    put(&b, "]");
    set(BLIPS, &b);
    return 1;
}

/* ------------------------------------------------------------------ what is left to collect */
static int tags_wait; /* places were found this time and there are more to look up: the next look comes sooner */
static int tag_left(int count, const uint8_t *tags, Buf *b, int *items) { /* how many, -1: not known yet */
    static struct { uint64_t of; int16_t at[3]; } where[128];
    int left = 0, known = 1, ask = 8, news = 0; /* they never move: each is looked up once, a few per round */
    for (int i = 0; i < count; i++) {
        uint64_t e = g64(tags + i * L->tag_size);
        uint8_t raw[0x80];
        Spot s;
        if (!e) continue;
        if (where[i].of != e) {
            if (!ask) { known = 0; continue; }
            ask--;
            if (!mem_read(e, raw, sizeof raw) || !spot(raw, sizeof raw, &s)) { known = 0; continue; }
            news = 1, where[i].of = e, where[i].at[0] = (int16_t)s.x, where[i].at[1] = (int16_t)s.y, where[i].at[2] = (int16_t)s.z;
        }
        if (tags[i * L->tag_size + 8] > L->tag_done) continue;
        left++;
        put(b, "%s[%d,%d,%d]", (*items)++ ? "," : "", where[i].at[0], where[i].at[1], where[i].at[2]);
    }
    tags_wait = !known && news;
    return known ? left : -1;
}
/* An i32 of its own; -1: not known */
static int own_number(int field) {
    uint8_t v[4];
    return field && has(field) && mem_read(global(field), v, 4) ? (int)g32(v) : -1;
}
static int collect(void) {
    static uint8_t picks[700 * 0x28], tags[128 * 0x10];
    int have_picks = 0, ntags = 0, n = 0;
    tags_wait = 0;
    uint8_t v[4];
    if (has(F_PICKUPS) && L->pickup_size > 0 && L->pickup_count * L->pickup_size <= (int)sizeof picks) {
        if (!mem_read(global(F_PICKUPS), picks, (uint32_t)(L->pickup_count * L->pickup_size))) return 0;
        have_picks = 1;
    }
    if (has(F_TAGS) && has(F_TAG_COUNT) && L->tag_size == 0x10 && mem_read(global(F_TAG_COUNT), v, 4) && g32(v) > 0 && g32(v) <= (uint32_t)L->tag_max && L->tag_max <= 128) {
        ntags = (int)g32(v);
        if (!mem_read(global(F_TAGS) - 8, tags, (uint32_t)(ntags * L->tag_size))) return 0;
    }
    Buf b = begin();
    put(&b, "\"groups\":[");
    for (int g = 0; g < GAME.ncollect && g < MAX_GROUPS; g++) {
        const Collect *c = &GAME.collect[g];
        size_t was = b.n;
        int items = 0, left = -1, got = -1, total = c->total, model = c->model;
        if (c->model_at) model = own_number(c->model_at), model = model > 0 ? model & 0xFFFF : -2; /* -2: matches none */
        int own_total = c->total_in_player > 0 && c->total_in_player + 4 <= L->player_size ? (int)g32(info + c->total_in_player) : own_number(c->total_at);
        if (own_total > 0 && own_total < 1000) total = own_total;
        put(&b, "%s{\"kind\":\"%s\",\"total\":%d,\"items\":[", n ? "," : "", c->kind, total);
        if (c->tags && ntags) left = tag_left(ntags, tags, &b, &items);
        else if ((model != NO || c->type != NO) && model != -2 && have_picks) {
            left = 0;
            for (int i = 0; i < L->pickup_count; i++) {
                const uint8_t *p = picks + i * L->pickup_size, *at = p + L->pickup_pos;
                if (!p[L->pickup_type] || (c->type != NO && p[L->pickup_type] != c->type) || (model != NO && (int)g16(p + L->pickup_model) != model) || p[L->pickup_flags] & 1) continue;
                if (L->pickup_spot) {
                    float x = gf(p + L->pickup_spot), y = gf(p + L->pickup_spot + 4), z = gf(p + L->pickup_spot + 8);
                    if (!sane(x, y, z)) continue;
                    left++;
                    put(&b, "%s[%.0f,%.0f,%.0f]", items++ ? "," : "", x, y, z);
                    continue;
                }
                left++;
                put(&b, "%s[%d,%d,%d]", items++ ? "," : "", (int16_t)g16(at) / 8, (int16_t)g16(at + 2) / 8, (int16_t)g16(at + 4) / 8);
            }
        }
        int32_t counter = c->counter_old && found.version[2] <= GAME.split_build ? c->counter_old : c->counter;
        if (counter && has(F_SCRIPT) && mem_read(global(F_SCRIPT) + (uint32_t)counter, v, 4) && g32(v) <= (uint32_t)total) got = (int)g32(v);
        if (c->in_player > 0 && c->in_player + 4 <= L->player_size && g32(info + c->in_player) <= (uint32_t)total) got = (int)g32(info + c->in_player);
        int own = own_number(c->counter_at);
        if (own >= 0 && own <= total) got = own;
        if (left < 0 && got < 0) { b.n = was; continue; }
        put(&b, "]");
        if (left >= 0) put(&b, ",\"left\":%d", left);
        if (got >= 0) put(&b, ",\"found\":%d", got);
        put(&b, "}"), n++;
    }
    put(&b, "]");
    set(COLLECT, &b);
    return 1;
}

/* ------------------------------------------------------------------ one look at the game */
static int fails, stopped, seen_player;
static uint32_t blips_at, collect_at;
static void stop(const char *why) {
    stopped = 1;
    for (int t = PLAYER; t < NTOPICS; t++) forget(t);
    stage("stopped", why);
}
static void costs(void) { /* what the reading costs, to the page */
    const char *why = stopped ? NULL : too_slow_look();
    if (why) stop(why);
    if (!rate_look(30000)) return;
    char at[sizeof stage_is], because[sizeof stage_why]; /* stage() writes to the two it is given here */
    memcpy(at, stage_is, sizeof at), memcpy(because, stage_why, sizeof because);
    stage(at, because[0] ? because : NULL);
}
static void part(int t, int (*look)(void), const char *empty) {
    if (part_fails[t] >= 3) return;
    if (look()) { part_fails[t] = 0; return; }
    if (++part_fails[t] < 3) return;
    plat_log("%s: could not be read three times, left out from now on", helper()->topics[t]);
    Buf b = begin();
    put(&b, "%s", empty);
    set(t, &b);
    hello(); /* names what is gone, so an empty list does not pass for an empty map */
}
static void tick(void) {
    uint32_t now = plat_ms();
    int p = player();
    if (p < 0) {
        if (++fails >= 3 && plat_alive()) stop("the game's memory could not be read");
        return;
    }
    fails = 0;
    if (!has(F_PLAYERS) || L->player_size <= 0) p = 1; /* no way to tell: read what there is */
    if (!p) {
        if (seen_player) plat_log("player: gone (menu or loading)"), forget(PLAYER), forget(STATUS), forget(BLIPS), forget(COLLECT);
        seen_player = 0;
        stage("menu", NULL);
        return;
    }
    if (!seen_player && topic[PLAYER].body) plat_log("player: {%.*s}", (int)topic[PLAYER].n, topic[PLAYER].body);
    if (!seen_player && topic[STATUS].body) plat_log("status: {%.*s}", (int)(topic[STATUS].n > 400 ? 400 : topic[STATUS].n), topic[STATUS].body);
    int first = !seen_player;
    seen_player = 1;
    if (first || now - blips_at >= BLIPS_MS) blips_at = now, part(BLIPS, blips, "\"list\":[]");
    if (first || now - collect_at >= (tags_wait ? PLAYER_MS : COLLECT_MS)) collect_at = now, part(COLLECT, collect, "\"groups\":[]");
    if (first && topic[BLIPS].body) plat_log("blips: {%.*s}", (int)(topic[BLIPS].n > 400 ? 400 : topic[BLIPS].n), topic[BLIPS].body);
    if (first && topic[COLLECT].body) plat_log("collect: {%.*s}", (int)(topic[COLLECT].n > 200 ? 200 : topic[COLLECT].n), topic[COLLECT].body);
    stage("playing", NULL);
}

static void new_session(void) {
    for (int t = PLAYER; t < NTOPICS; t++) forget(t);
    memset(part_fails, 0, sizeof part_fails), hello();
    session_new();
    fails = stopped = seen_player = 0, stage_why[0] = 0;
}
/* The running game must be the file that was looked through: 1 yes, 0 another one, -1 can't be read */
static int same_program(void) {
    uint32_t stamp, image;
    return mem_program(base, &stamp, &image) ? stamp == found.stamp && image == found.image : -1;
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    (void)game_dir, (void)own_dir;
    uint32_t pid = 0, first = 0, look = plat_ms(), next = look;
    int live = 0, tries = 0, was = 0, given_up = 0;
    new_session(), files(), stage("launcher", NULL);
    if (link_token_missing()) plat_log("link: DroidDeck gave no token; is the companion turned on for this game?");
    if (link_poll()) flush(1);
    find_all(&found), hello();
    if (link_poll()) flush(1);
    assets_make(again), files();
    look = plat_ms();
    while (!plat_quit()) {
        int link = link_poll();
        uint32_t now = plat_ms();
        if (link && !was) slow_from_now();
        was = link != 0;
        if (live && !plat_alive()) plat_log("game: closed"), plat_close(), live = 0, pid = 0, new_session(), stage("launcher", NULL);
        if (!live && (int32_t)(now - look) >= 0) { /* also without a link, so the log tells how far it gets */
            look = now + 1000;
            uint32_t p = plat_find(GAME.exe);
            if (p != pid) {
                if (pid) new_session();
                pid = p, first = now, tries = given_up = 0;
                if (p) plat_log("game: %s is running, process %u", GAME.exe, p);
            }
            if (!pid) stage("launcher", NULL);
            else if (given_up) {}
            else if (now - first < SETTLE_MS) stage("starting", NULL);
            else if (!found.ok) given_up = 1, stage("unsupported", "the game's program file could not be read");
            else if (!(base = plat_module(pid, GAME.exe)) || !plat_open(pid)) {
                if (++tries >= 5) given_up = 1, stage("stopped", "the game could not be opened for reading");
            } else {
                int same = same_program();
                if (same == 1) live = 1, next = plat_ms(), plat_log("game: opened, for reading only"), stage("menu", NULL);
                else {
                    plat_close();
                    if (!same) given_up = 1, stage("unsupported", "the running game is not the program in the game's folder");
                    else if (++tries >= 5) given_up = 1, stage("stopped", "the game's memory could not be read");
                }
            }
        }
        /* nobody looking: one look for the log, then the game is left alone */
        if (live && !stopped && (link || !seen_player) && (int32_t)(now - next) >= 0) next = now + (link ? PLAYER_MS : 5000), tick();
        if (live) costs();
        if (link) flush(link == 2);
        plat_sleep(link ? 50 : 250);
    }
    plat_close();
}
