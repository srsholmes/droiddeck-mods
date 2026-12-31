/* Reads VVVVVV from outside and tells the page what it read. It only ever reads. The frame of this file (topics, steps, the
 * budget) is game-link/native; where things are is addr.h, and find.c for the three objects they are in.
 *
 *   four times a second:  the room, Viridian, the numbers
 *   once a second:        the explored rooms, deaths by room, trinkets */
#include "addr.h"
#include "find.h"
#include "helper.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define EXPORTER "0.1.0"
#ifndef SETTLE_MS
#define SETTLE_MS 8000u /* the game's start is left alone */
#endif
#define TICK_MS 250u
#define SLOW_MS 1000u
#define ROOMS 400
#define NAME_MAX_BYTES 120

enum { HELLO, STEPS, STATUS, PLACE, ME, RUN, CLOCK, MAP, DEATHS, TRIAL, SAVES, NTOPICS };
enum { ATTACHED, BUILD, DATA, NSTEPS };

const Helper *helper(void) {
    static const char *const watch[] = { GAME_EXE, NULL };
    static const char *const topics[] = { "hello", "steps", "status", "place", "me", "run", "clock", "map", "deaths", "trial", "saves", NULL };
    static const char *const names[] = { "attached", "build", "data", NULL };
    static const Helper h = {
        .title = "VVVVVV", .version = EXPORTER, .starter = GAME_EXE, .game = GAME_EXE, .watch = watch, .linger_ms = 5000,
        .log = "VVVVVVDS.log", .port = 27492, .topics = topics, .steps = names, .steps_topic = STEPS,
        .calls = 80, .bytes = 200000, .top = TOP_32,
    };
    return &h;
}

static uint32_t game, map, obj; /* the three objects, in the game's memory */
static uint8_t g[G_BLOCK], m[M_BLOCK_N];

static int whole(const uint8_t *p) { return (int32_t)g32(p); }

/* ------------------------------------------------------------------ small things to tell */
static const char *stage = "";
static void status(const char *now, const char *mode) {
    static const char *was_mode;
    if (!strcmp(now, stage) && mode == was_mode) return;
    if (strcmp(now, stage)) plat_log("stage: %s", now);
    stage = now, was_mode = mode;
    Buf b = begin();
    put(&b, "\"stage\":\"%s\"", now);
    if (mode) put(&b, ",\"mode\":\"%s\"", mode);
    set(STATUS, &b);
}
static void inactive(int t) {
    Buf b = begin();
    put(&b, "\"active\":false");
    set(t, &b);
}
/* One line for each kind of refused value; the next one only after that kind was good again. */
enum { R_STATE, R_NUMBERS, R_ROOMS, R_LISTS, R_KINDS };
static int refused[R_KINDS];
static int refuse(int kind, const char *what, long value) {
    if (!refused[kind]) plat_log("refused: %s %ld", what, value);
    refused[kind] = 1;
    return 0;
}

/* ------------------------------------------------------------------ text */
/* Keeps whole UTF-8 characters only: a player-made level can hold anything, and half a character would spoil the line. */
static void clean_text(const uint8_t *in, size_t n, char *out, size_t cap) {
    size_t k = 0;
    for (size_t i = 0; i < n && in[i];) {
        uint8_t c = in[i];
        size_t len = c < 0x80 ? 1 : c >= 0xC2 && c < 0xE0 ? 2 : c >= 0xE0 && c < 0xF0 ? 3 : c >= 0xF0 && c < 0xF5 ? 4 : 0;
        int good = len && i + len <= n && c != 0x7F && c >= 0x20;
        for (size_t j = 1; good && j < len; j++) good = (in[i + j] & 0xC0) == 0x80;
        if (good && len == 3 && ((c == 0xE0 && in[i + 1] < 0xA0) || (c == 0xED && in[i + 1] > 0x9F))) good = 0;
        if (good && len == 4 && ((c == 0xF0 && in[i + 1] < 0x90) || (c == 0xF4 && in[i + 1] > 0x8F))) good = 0;
        if (!good) { i++; continue; }
        if (k + len >= cap) break;
        memcpy(out + k, in + i, len), k += len, i += len;
    }
    out[k] = 0;
}
/* A text that ends with a 0, sixteen bytes at a time: what follows it may not be readable. */
static int read_text(uint32_t at, char *out, size_t cap) {
    uint8_t b[NAME_MAX_BYTES + 1];
    size_t n = 0;
    out[0] = 0;
    if (!at) return 1;
    while (n < NAME_MAX_BYTES) {
        uint32_t k = 16 - (at + (uint32_t)n) % 16;
        if (k > NAME_MAX_BYTES - n) k = (uint32_t)(NAME_MAX_BYTES - n);
        if (!mem_read(at + n, b + n, k)) return 0;
        const void *end = memchr(b + n, 0, k);
        n += k;
        if (end) break;
    }
    clean_text(b, n, out, cap);
    return 1;
}
/* The compiler's own kind of text, already read: inside itself when short. */
static int read_string(const uint8_t *s, char *out, size_t cap) {
    uint32_t n = g32(s + 16), room = g32(s + 20);
    out[0] = 0;
    if (n > room || room > 1u << 20) return 0;
    if (room < 16) { clean_text(s, n, out, cap); return 1; }
    uint8_t b[NAME_MAX_BYTES];
    if (n > sizeof b) n = sizeof b;
    if (n && !mem_read(g32(s), b, n)) return 0;
    clean_text(b, n, out, cap);
    return 1;
}

/* ------------------------------------------------------------------ the parts of a look */
static int clock_ok(const uint8_t *p) { /* seconds, minutes, hours */
    return g32(p) < 60 && g32(p + 4) < 60 && g32(p + 8) < 10000;
}
static uint32_t clock_of(const uint8_t *p) { return g32(p) + 60 * g32(p + 4) + 3600 * g32(p + 8); }
static void put_crew(Buf *b, const uint8_t *crew) {
    put(b, "\"crew\":[");
    for (int i = 0; i < 6; i++) put(b, "%s%s", i ? "," : "", crew[i] ? "true" : "false");
    put(b, "]");
}

static void saves(void) {
    static const struct { const char *name; uint32_t at; } save[] = { { "auto", G_AUTO }, { "quick", G_QUICK } };
    Buf b = begin();
    int n = 0;
    for (int i = 0; i < 2; i++) {
        const uint8_t *s = g + save[i].at;
        if (s[S_EXISTS] != 1 || !clock_ok(s + S_SECONDS) || g32(s + S_TRINKETS) > 100) continue;
        put(&b, "%s\"%s\":{\"seconds\":%u,\"trinkets\":%u,", n++ ? "," : "", save[i].name, clock_of(s + S_SECONDS), g32(s + S_TRINKETS));
        put_crew(&b, s + S_CREW);
        put(&b, "}");
    }
    set(SAVES, &b);
}

/* Up to `most` rooms of a list the game keeps: pairs of column and row. -1 when it makes no sense or can't be read. */
static int rooms_of(const uint8_t *list, uint8_t (*out)[2], int most) {
    uint32_t from = g32(list), to = g32(list + 4);
    uint8_t b[40 * 8];
    if (from > to || (to - from) % 8 || to - from > sizeof b || (int)((to - from) / 8) > most) return -1;
    int n = (int)((to - from) / 8);
    if (n && !mem_read(from, b, (uint32_t)n * 8)) return -1;
    for (int i = 0; i < n; i++) {
        uint32_t x = g32(b + 8 * i), y = g32(b + 8 * i + 4);
        if (x > 19 || y > 19) return -1;
        out[i][0] = (uint8_t)x, out[i][1] = (uint8_t)y;
    }
    return n;
}
static void put_rooms(Buf *b, const char *name, uint8_t (*r)[2], int n) {
    put(b, ",\"%s\":[", name);
    for (int i = 0; i < n; i++) put(b, "%s[%u,%u]", i ? "," : "", r[i][0], r[i][1]);
    put(b, "]");
}
static uint8_t collect[100];
static int slow_look(int custom) { /* 0: could not be read */
    static uint8_t seen[ROOMS], died[ROOMS * 4], got[100];
    uint8_t ports[40][2], coins[40][2];
    if (!mem_read(obj + O_COLLECT, got, sizeof got) || !mem_read(map + M_DEATHS, died, sizeof died)) return 0;
    for (int i = 0; i < 100; i++) if (got[i] > 1) { refuse(R_ROOMS, "a trinket's mark", got[i]); return 1; }
    memcpy(collect, got, sizeof got);
    if (custom) return 1;
    if (!mem_read(map + M_SEEN, seen, sizeof seen)) return 0;
    Buf b = begin();
    put(&b, "\"seen\":\"");
    for (int i = 0; i < ROOMS; i++) {
        if (seen[i] > 1) { refuse(R_ROOMS, "a room's mark", seen[i]); return 1; }
        put(&b, "%u", seen[i]);
    }
    int np = rooms_of(m + M_TELEPORTERS, ports, 40), nc = rooms_of(m + M_TRINKETS, coins, 40);
    if (np < 0 || nc < 0) { refuse(R_LISTS, "the list of teleporters or trinkets", np < 0 ? np : nc); return 1; }
    refused[R_LISTS] = refused[R_ROOMS] = 0;
    put(&b, "\"");
    put_rooms(&b, "teleporters", ports, np);
    put_rooms(&b, "trinkets", coins, nc);
    const uint8_t *s = m + M_SHOWS;
    put(&b, ",\"shows\":{\"teleporters\":%s,\"targets\":%s,\"trinkets\":%s}", s[0] ? "true" : "false", s[1] ? "true" : "false", s[2] ? "true" : "false");
    set(MAP, &b);

    int n = 0;
    b = begin();
    put(&b, "\"rooms\":[");
    for (int i = 0; i < ROOMS; i++) {
        uint32_t k = g32(died + 4 * i);
        if (k && k < 1000000) put(&b, "%s[%d,%u]", n++ ? "," : "", i, k);
    }
    put(&b, "]");
    set(DEATHS, &b);
    return 1;
}

static int numbers(int custom) {
    static char hardest[NAME_MAX_BYTES + 1];
    static uint8_t was[TEXT_N + 4];
    int deaths = whole(g + G_DEATHS), flips = whole(g + G_FLIPS), most = whole(g + G_HARDEST_DEATHS);
    if (deaths < 0 || deaths > 10000000) return refuse(R_NUMBERS, "deaths", deaths), 1;
    if (flips < 0) return refuse(R_NUMBERS, "flips", flips), 1;
    if (!clock_ok(g + G_FRAMES + 4)) return refuse(R_NUMBERS, "the time, seconds", whole(g + G_FRAMES + 4)), 1;
    refused[R_NUMBERS] = 0;
    Buf b = begin();
    put(&b, "\"seconds\":%u", clock_of(g + G_FRAMES + 4));
    set(CLOCK, &b);

    if (memcmp(was, g + G_HARDEST, sizeof was)) { /* its text is read again only when it changed */
        if (!read_string(g + G_HARDEST, hardest, sizeof hardest)) hardest[0] = 0;
        memcpy(was, g + G_HARDEST, sizeof was);
    }
    b = begin();
    put(&b, "\"deaths\":%d,\"flips\":%d,", deaths, flips);
    put_crew(&b, g + G_CREW);
    put(&b, ",\"trinkets\":[");
    for (int i = 0, n = 0; i < (custom ? 100 : 20); i++) if (collect[i]) put(&b, "%s%d", n++ ? "," : "", i);
    put(&b, "]");
    if (most > 0 && most <= deaths) {
        put(&b, ",\"hardest\":{\"deaths\":%d", most);
        if (hardest[0]) put(&b, ",\"name\":"), put_text(&b, hardest);
        put(&b, "}");
    }
    set(RUN, &b);
    return 1;
}

static int viridian(int tower) {
    uint8_t list[8], t[16 * THING];
    if (!mem_read(obj + O_THINGS, list, sizeof list)) return 0;
    uint32_t from = g32(list), n = (g32(list + 4) - from) / THING;
    if (g32(list + 4) < from || n > 10000) return refuse(R_LISTS, "the things in the room", (long)n), 1;
    if (n > 16) n = 16; /* Viridian is made first. The game blinks a dead one, so a hidden Viridian is still where it was */
    if (n && !mem_read(from, t, n * THING)) return 1; /* the game was just moving them */
    Buf b = begin();
    put(&b, "\"flipped\":%s", g32(g + G_GRAVITY) == 1 ? "true" : "false");
    if (whole(g + G_DEATHSEQ) != -1) put(&b, ",\"dead\":true");
    for (uint32_t i = 0; i < n; i++) {
        const uint8_t *p = t + i * THING;
        if (g32(p + T_TYPE)) continue;
        double x = (whole(p + T_X) + 12) / 320.0, y = (whole(p + T_Y) + 12) / (tower ? 5600.0 : 240.0);
        if (x < -1 || x > 2 || y < -1 || y > 2) break;
        put(&b, ",\"x\":%.2f,\"y\":%.3f", x < 0 ? 0 : x > 1 ? 1 : x, y < 0 ? 0 : y > 1 ? 1 : y);
        break;
    }
    set(ME, &b);
    return 1;
}

static int settled; /* two looks in a row found the player in this room */
static int room_known; /* and it is last_x, last_y */
static uint32_t last_x, last_y;
static void no_place(void) { room_known = settled = 0, inactive(PLACE); }
static int place(int custom, int final) {
    uint32_t x = g32(g + G_ROOMX), y = g32(g + G_ROOMY);
    int same = room_known && x == last_x && y == last_y;
    room_known = 1, last_x = x, last_y = y;
    settled = same;
    if (!same) return 1; /* its name may not be there yet */
    char name[NAME_MAX_BYTES + 1], hidden[NAME_MAX_BYTES + 1], title[NAME_MAX_BYTES + 1] = "";
    uint8_t now[8], s[TEXT_N];
    if (!read_text(g32(m + M_NAME), name, sizeof name) || !read_text(g32(m + M_HIDDEN), hidden, sizeof hidden)) return 1;
    if (m[M_CUSTOM] && m[M_REAL] && (!mem_read(game + G_TITLE, s, sizeof s) || !read_string(s, title, sizeof title))) title[0] = 0;
    if (!mem_read(game + G_ROOMX, now, 8)) return 0;
    if (g32(now) != x || g32(now + 4) != y) return 1; /* walked on in between */
    Buf b = begin();
    put(&b, "\"active\":true");
    if (!custom && !final && x >= 100 && x < 120 && y >= 100 && y < 120) put(&b, ",\"at\":[%u,%u]", x - 100, y - 100);
    if (final && !custom) put(&b, ",\"final\":true");
    if (hidden[0] || name[0]) put(&b, ",\"name\":"), put_text(&b, hidden[0] ? hidden : name);
    if (title[0]) put(&b, ",\"level\":"), put_text(&b, title);
    set(PLACE, &b);
    return 1;
}
static void trial(void) {
    int par = whole(g + G_PAR), target = whole(g + G_TARGET);
    if (!g[G_TRIAL] || par < 0 || par > 100000 || target < 0 || target > 100) { inactive(TRIAL); return; }
    Buf b = begin();
    put(&b, "\"active\":true,\"par\":%d,\"trinkets\":%d,\"late\":%s,\"ready\":%s", par, target, g[G_LATE] ? "true" : "false", whole(g + G_COUNTDOWN) > 0 ? "true" : "false");
    set(TRIAL, &b);
}

/* One look. 0 when the game could not be read. */
static uint32_t slow_look_at;
static int slow_due;
static int look(void) {
    uint8_t from[2]; /* where the options were opened: in play, in the level editor */
    if (!mem_read(game, g, sizeof g) || !mem_read(map + M_BLOCK, m, sizeof m) || !mem_read(game + G_INGAME, from, 2)) return 0;
    if (memcmp(g, MARK, sizeof MARK)) return 0;
    uint32_t state = g32(g + G_STATE);
    if (state > 7) return refuse(R_STATE, "the game's state", (long)state);
    refused[R_STATE] = 0;
    step_to(DATA, 1, NULL);
    saves();
    int playing = state == 0, paused = state == 2 || state == 3 || (state == 1 && from[0] && !from[1]);
    if (!playing && !paused) {
        no_place(), inactive(TRIAL);
        slow_due = 1;
        status(state == 4 || state == 5 ? "complete" : state == 7 ? "starting" : "menu", (state == 4 || state == 5) && m[M_CUSTOM] ? "level" : NULL);
        return 1;
    }
    int custom = m[M_CUSTOM] != 0, final = m[M_FINAL] != 0;
    int tower = m[M_TOWER] && !m[M_MINITOWER] && !custom && !final;
    uint32_t now = plat_ms();
    if (slow_due || now - slow_look_at >= SLOW_MS) {
        slow_due = 0, slow_look_at = now;
        if (!slow_look(custom)) return 0;
    }
    if (!numbers(custom) || !place(custom, final) || (settled && !viridian(tower))) return 0; /* where Viridian is belongs to the room told */
    trial();
    status(playing ? "playing" : "paused",
           custom ? "level" : g[G_TRIAL] ? "trial" : g[G_NODEATH] ? "nodeath" : g[G_REPLAY] ? "replay" : g[G_LAB] ? "lab" : "story");
    return 1;
}

/* ------------------------------------------------------------------ finding the game */
static void clean(void) {
    static const int all[] = { ME, RUN, CLOCK, MAP, DEATHS, SAVES };
    for (size_t i = 0; i < sizeof all / sizeof *all; i++) forget(all[i]);
    no_place(), inactive(TRIAL);
    memset(collect, 0, sizeof collect), memset(refused, 0, sizeof refused);
    slow_due = 1;
}
static void hello(const char *version) {
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\"");
    if (version[0]) put(&b, ",\"game\":\"%s\"", version);
    set(HELLO, &b);
}
static void new_session(void) {
    clean();
    session_new();
    hello("");
    steps_clear();
    stage = "";
    status("starting", NULL);
}
static void stop(const char *why) {
    plat_log("stopped reading: %s", why);
    clean();
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps();
    status("stopped", NULL);
}
/* The program on disk says where the objects are. 0: this build is not read. */
static int known_build(Found *f) {
    size_t n;
    uint8_t *exe = file_whole(GAME_EXE, 32u << 20, &n);
    const char *why = exe ? find(exe, n, f) : "its program could not be read from disk";
    free(exe);
    plat_log("program: %u bytes, version %s, %s", (unsigned)n, exe && f->version[0] ? f->version : "unknown", why ? why : "laid out as expected");
    if (exe) hello(f->version);
    if (why) { step_to(BUILD, 2, why); status("unsupported", NULL); return 0; }
    plat_log("program: map at %x, things at %x", f->map, f->obj);
    step_to(BUILD, 1, NULL);
    return 1;
}
/* The game object says its own name. It is looked for right before the map first, where it was in 2.4.4, then everywhere
 * the program keeps what changes, a piece at a time. */
static uint32_t find_mark(uint32_t base, const Found *f) {
    static uint8_t piece[65536 + sizeof MARK];
    uint8_t b[sizeof MARK];
    uint32_t guess = base + f->map - 2784;
    if (f->map > 2784 && mem_read(guess, b, sizeof b) && !memcmp(b, MARK, sizeof b)) return guess;
    uint32_t from = base + f->data, end = from + f->data_n;
    plat_log("the game object is not right before the map; looking through %u KB", f->data_n / 1024);
    for (uint32_t at = from; at < end && !plat_quit() && plat_alive(); at += 65536) {
        uint32_t n = end - at < sizeof piece ? end - at : (uint32_t)sizeof piece;
        if (!mem_read(at, piece, n)) continue;
        for (uint32_t i = 0; i + sizeof MARK <= n; i += 4)
            if (piece[i] == '[' && !memcmp(piece + i, MARK, sizeof MARK)) return at + i;
        flush(link_poll() == 2); /* a few seconds may pass */
    }
    return 0;
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    uint32_t pid = 0, seen = 0, next = plat_ms(), base = 0, stamp, size;
    int live = 0, over = 0, tries = 0, fails = 0, was = 0;
    Found found;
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
                    live = 1, fails = tries = 0;
                    step_to(ATTACHED, 1, NULL);
                    if (!known_build(&found)) over = 1;
                    else map = base + found.map, obj = base + found.obj, game = 0;
                    slow_from_now();
                }
            }
        } else if (live && !over && (int32_t)(now - next) >= 0) {
            next = now + TICK_MS;
            if (!game) {
                game = find_mark(base, &found);
                if (game) plat_log("the game object is at %x", game), fails = 0;
                else if (++tries >= 3) over = 1, step_to(DATA, 2, "its numbers were not found in memory"), stop("the game's numbers were not found in memory");
                else next = plat_ms() + 5000; /* the game may still be loading */
            } else if (look()) fails = 0;
            else if (++fails >= 20 && plat_alive()) over = 1, stop("the game's memory could not be read");
            const char *why = over ? NULL : too_slow_look();
            if (why) over = 1, stop(why);
            if (rate_look(30000)) steps();
        }
        flush(link == 2);
        plat_sleep(25);
    }
}
