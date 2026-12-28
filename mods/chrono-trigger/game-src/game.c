/* Reads Chrono Trigger from outside and tells the page what it read. It only ever reads: it copies blocks out of the
 * other process and looks at the copies. What the numbers mean is worked out on the page. The frame of this file (topics,
 * steps, the reading budget) is the one of our Final Fantasy X companion. */
#include "core.h"
#include "addr.h"
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define EXPORTER "0.1.2"
#ifndef SETTLE_MS
#define SETTLE_MS 10000u     /* the game's start is left alone */
#endif
#define FIELD_MS 500u
#define BATTLE_MS 250u
#define SEND_MS 500u         /* a topic goes out at most twice a second */
#define BEAT_MS 2000u
#define MAX_LINE (16u << 10)
#ifndef UNKNOWN_MS
#define UNKNOWN_MS 3000u     /* a screen this file does not know: this long the last known one stays */
#endif
/* kept in every half second, so in every second twice this */
#define WIN_MS 500u
#define WIN_CALLS 100u
#define WIN_BYTES 500000u
#define CHUNK 65536u
/* A read may hold up the game while it lasts, so what counts is the share of the time spent in reads:
 * over a tenth for two windows in a row, or over half of one, and the reading stops for good. */
#define SLOW_WINDOW_MS 5000u
#define SLOW_PERCENT 10u
#define FROZEN_PERCENT 50u

/* ------------------------------------------------------------------ text */
void put(Buf *b, const char *fmt, ...) {
    va_list a;
    if (b->n >= b->cap) return;
    va_start(a, fmt);
    int k = vsnprintf(b->p + b->n, b->cap - b->n, fmt, a);
    va_end(a);
    b->n = k < 0 || (size_t)k >= b->cap - b->n ? b->cap : b->n + (size_t)k; /* full: the line is dropped whole */
}
void put_text(Buf *b, const char *s) {
    put(b, "\"");
    for (; *s; s++) {
        if (*s == '"' || *s == '\\') put(b, "\\%c", *s);
        else if ((unsigned char)*s >= 0x20) put(b, "%c", *s);
    }
    put(b, "\"");
}

static uint32_t g8(const uint8_t *p) { return p[0]; }
static uint32_t g16(const uint8_t *p) { return p[0] | (uint32_t)p[1] << 8; }
static uint32_t g32(const uint8_t *p) { return g16(p) | g16(p + 2) << 16; }

/* ------------------------------------------------------------------ reading */
static uint32_t base, dll;                  /* where the game and its libcocos2d.dll are */
static uint32_t win_at, win_calls, win_bytes, total_calls, total_bytes, total_ms, worst_ms, stat_at;
static uint32_t slow_at, slow_ms;            /* the window the reads are timed in, and how long they took in it */
static int ok(uint32_t va) { return va >= 0x10000u; }

/* Waits when the budget of this half second is used up, so no path can go over it. */
static int rd(uint32_t va, void *out, uint32_t n) {
    uint8_t *o = out;
    if (!ok(va) || va + (uint64_t)n > 0xFFFFFFFFull) return 0;
    while (n) {
        uint32_t k = n < CHUNK ? n : CHUNK, now = plat_ms();
        if (now - win_at >= WIN_MS) win_at = now, win_calls = win_bytes = 0;
        if (win_calls + 1 > WIN_CALLS || win_bytes + k > WIN_BYTES) {
            plat_sleep(WIN_MS - (now - win_at));
            continue;
        }
        win_calls++, win_bytes += k, total_calls++, total_bytes += k;
        int good = plat_read(va, o, k);
        uint32_t took = plat_ms() - now;
        total_ms += took, slow_ms += took;
        if (took > worst_ms) worst_ms = took;
        if (!good) return 0;
        va += k, o += k, n -= k;
    }
    return 1;
}
static int rd32(uint32_t va, uint32_t *v) { uint8_t b[4]; if (!rd(va, b, 4)) return 0; *v = g32(b); return 1; }

/* ------------------------------------------------------------------ topics */
enum { HELLO, STEPS, SCENE, ART, PARTY, PLACE, SAVED, BATTLE, NTOPICS }; /* from PARTY on: only with a game loaded */
static const char *const TOPIC[NTOPICS] = { "hello", "steps", "scene", "art", "party", "place", "save", "battle" };
static struct { char *body; size_t n, cap; uint32_t sent_at; int dirty, sent; } topic[NTOPICS];
static char session[24];
static uint32_t seq, last_line;
static char *scratch;

static Buf begin(void) { Buf b = { scratch, 0, MAX_LINE - 200 }; return b; }
static void set(int t, const Buf *b) {
    if (b->n >= b->cap) { plat_log("%s: too long, not sent", TOPIC[t]); return; }
    if (topic[t].body && topic[t].n == b->n && !memcmp(topic[t].body, b->p, b->n)) return;
    if (topic[t].cap < b->n + 1) {
        char *p = realloc(topic[t].body, b->n + 1); /* never of 0 bytes: "no room" is a line too */
        if (!p) return;
        topic[t].body = p, topic[t].cap = b->n + 1;
    }
    memcpy(topic[t].body, b->p, b->n);
    topic[t].n = b->n, topic[t].dirty = 1;
}
static void forget(int t) { topic[t].n = 0, topic[t].dirty = 0; free(topic[t].body), topic[t].body = NULL, topic[t].cap = 0; }

static int line(const char *t, const char *body, size_t n) {
    static char *out;
    if (!out && !(out = malloc(MAX_LINE))) return 0;
    int k = snprintf(out, MAX_LINE, "{\"t\":\"%s\",\"v\":1,\"session\":\"%s\",\"seq\":%u", t, session, ++seq);
    if (n) out[k++] = ',', memcpy(out + k, body, n), k += (int)n;
    out[k++] = '}';
    last_line = plat_ms();
    return link_line(out, (size_t)k);
}
static void flush(int fresh) {
    uint32_t now = plat_ms();
    for (int t = 0; t < NTOPICS; t++) {
        if (!topic[t].body || (!fresh && (!topic[t].dirty || (topic[t].sent && now - topic[t].sent_at < SEND_MS)))) continue;
        if (!line(TOPIC[t], topic[t].body, topic[t].n)) return;
        topic[t].dirty = 0, topic[t].sent = 1, topic[t].sent_at = now;
    }
    if (plat_ms() - last_line >= BEAT_MS) line("beat", NULL, 0); /* the lines above took time */
}

/* ------------------------------------------------------------------ what worked so far */
enum { ATTACHED, BUILD, SAVE, SCREEN, FIGHT, NSTEPS };
static const char *const STEP[NSTEPS] = { "attached", "build", "save", "screen", "battle" };
static int step[NSTEPS];                    /* 0 waiting, 1 ok, 2 failed */
static uint32_t rate_calls, rate_kb, rate_ms;
static char why_not[NSTEPS][80], why_stopped[80];

static void steps(void) {
    static const char *const word[] = { "waiting", "ok", "failed" };
    Buf b = begin();
    for (int i = 0; i < NSTEPS; i++) put(&b, "%s\"%s\":\"%s\"", i ? "," : "", STEP[i], word[step[i]]);
    if (rate_calls) put(&b, ",\"calls\":%u,\"kb\":%u,\"slowest\":%u", rate_calls, rate_kb, rate_ms);
    char note[sizeof why_not + sizeof why_stopped] = "";
    size_t n = 0;
    if (why_stopped[0]) snprintf(note, sizeof note, "%s", why_stopped);
    else for (int i = 0; i < NSTEPS; i++)
        if (step[i] == 2 && why_not[i][0]) n += (size_t)snprintf(note + n, sizeof note - n, "%s%s", n ? "; " : "", why_not[i]);
    if (note[0]) put(&b, ",\"note\":"), put_text(&b, note);
    set(STEPS, &b);
}
static void step_to(int s, int v, const char *why) {
    if (step[s] == v) return;
    step[s] = v;
    plat_log("step %s: %s%s%s", STEP[s], v == 1 ? "ok" : v == 2 ? "FAILED" : "waiting", why ? ", " : "", why ? why : "");
    snprintf(why_not[s], sizeof why_not[s], "%s", v == 2 && why ? why : "");
    steps();
}
static void rates(void) {
    uint32_t now = plat_ms(), span = now - stat_at;
    if (span < 10000) return;
    uint32_t c = total_calls * 1000 / span, k = (uint32_t)(total_bytes / 1.024 / span);
    if (step[ATTACHED] == 1 && (c || k)) {
        static int lines;
        rate_calls = c, rate_kb = k, rate_ms = worst_ms;
        if (lines++ < 60) plat_log("reads: %u calls and %u KB a second, slowest %u ms, %u.%u%% of the time", c, k, worst_ms, total_ms * 100 / span, total_ms * 1000 / span % 10);
        steps();
    }
    total_calls = total_bytes = total_ms = worst_ms = 0, stat_at = now;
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
        uint32_t mhp = g32(r + 0x10), hp = g32(r + 0x14), mmp = g32(r + 0x18), mp = g32(r + 0x1C), level = g32(r + 0x40), techs = g32(S(TECHS) + 4 * id);
        if (!mhp || mhp > 999 || hp > mhp || mmp > 99 || mp > mmp || !level || level > 99 || techs > 8) continue;
        seen |= 1u << id;
        put(&b, "%s{\"id\":%u", n++ ? "," : "", id);
        name(&b, id);
        put(&b, ",\"front\":%s,\"level\":%u,\"hp\":%u,\"maxHp\":%u,\"mp\":%u,\"maxMp\":%u,\"techs\":%u}", k < 3 ? "true" : "false", level, hp, mhp, mp, mmp, techs);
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
static int fails, slow, stopped;            /* slow: windows in a row with too much reading */

static void stop(const char *why) {
    stopped = 1;
    plat_log("stopped reading: %s", why);
    for (int i = PARTY; i < NTOPICS; i++) forget(i);
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps();
    scene("stopped");
}

static void slow_from_now(void) { slow_at = plat_ms(), slow_ms = 0; }
static void too_slow(void) {
    uint32_t span = plat_ms() - slow_at;
    if (stopped || span < SLOW_WINDOW_MS) return;
    uint32_t share = slow_ms * 100 / span;
    slow = share >= SLOW_PERCENT ? slow + 1 : 0;
    if (slow) plat_log("reads: %u%% of the last %u ms went into reading", share, span);
    slow_from_now();
    if (slow >= 2 || share >= FROZEN_PERCENT) stop("reading the game is too slow on this setup");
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
    static int n;
    snprintf(session, sizeof session, "%x-%d", plat_ms(), ++n);
    for (int i = SCENE; i < NTOPICS; i++) if (i != ART) forget(i);
    for (int i = 0; i < NTOPICS; i++) topic[i].dirty = topic[i].body != NULL, topic[i].sent = 0; /* the page starts from nothing */
    memset(step, 0, sizeof step), memset(why_not, 0, sizeof why_not), slow_from_now();
    fails = slow = stopped = playing = looks = battle_fails = 0, why_stopped[0] = 0, rate_calls = 0;
    steps();
}

/* 1 the build this file knows, 0 another, -1 could not be read */
static int same_build(const char *what, uint32_t mod, uint32_t stamp, uint32_t size) {
    uint8_t d[0x40], h[0x60];
    if (!rd(mod, d, sizeof d) || d[0] != 'M' || d[1] != 'Z' || g32(d + 0x3C) > 4096 || !rd(mod + g32(d + 0x3C), h, sizeof h)) return -1;
    if (g32(h) != 0x4550) return -1;
    plat_log("game: %s stamp %08x, size %08x, loaded at %08x", what, g32(h + 8), g32(h + 0x50), mod);
    return g32(h + 8) == stamp && g32(h + 0x50) == size;
}

void game_run(void) {
    uint32_t pid = 0, seen = 0, look = plat_ms(), next = look;
    int live = 0, tries = 0, was = 0;
    if (!(scratch = malloc(MAX_LINE))) return;
    new_session();
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\",\"build\":\"" BUILD_NAME "\"");
    set(HELLO, &b);
    if (link_token_missing()) plat_log("link: DroidDeck gave no token; is the companion turned on for this game?");
    stat_at = plat_ms();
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
            else if (!(base = plat_module(pid, GAME_EXE)) || !(dll = plat_module(pid, GAME_DLL)) || !plat_open(pid)) {
                if (++tries >= 3) step_to(ATTACHED, 2, "the game could not be opened for reading");
            } else {
                int same = same_build("exe", base, EXE_STAMP, EXE_SIZE);
                if (same == 1) same = same_build("libcocos2d", dll, DLL_STAMP, DLL_SIZE);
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
        if (live && !stopped && (int32_t)(now - next) >= 0) next = now + tick(), too_slow();
        if (live && playing) art_start();
        b = begin(), art_body(&b), set(ART, &b);
        rates();
        flush(link == 2);
        plat_sleep(50);
    }
    plat_close();
}
