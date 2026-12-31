/* Reads Black Mesa from outside and tells the page what it read. It only ever reads. The frame of this file (topics, steps,
 * the budget) is game-link/native; where things are is worked out by layout.c at every start.
 *
 *   four times a second: the level, the player, the weapon in hand: about seven reads, seven KB
 *
 * The game is opened only when it runs with "-insecure", see insecure.h. On a server that is not this very program nothing more is read, and the game is let go,
 * until it is started again. */
#include "helper.h"
#include "insecure.h"
#include "layout.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define EXPORTER "0.1.0"
#define GAME_EXE "bms.exe"
#ifndef SETTLE_MS
#define SETTLE_MS 8000u /* the game's start is left alone */
#endif
#ifndef LOST_MS
#define LOST_MS 20000u /* in a level for this long without a player: he is not where we look */
#endif
#define TICK_MS 250u
#define PLAYER_MAX 0x8100u

enum { HELLO, STEPS, VITALS, AMMO, PLACE, STATUS, NTOPICS };
enum { ATTACHED, LEVEL, PLAYER, NSTEPS };

const Helper *helper(void) {
    static const char *const watch[] = { GAME_EXE, NULL };
    static const char *const topics[] = { "hello", "steps", "vitals", "ammo", "place", "status", NULL };
    static const char *const names[] = { "attached", "level", "player", NULL };
    static const Helper h = {
        .title = "Black Mesa", .version = EXPORTER, .starter = GAME_EXE, .game = GAME_EXE, .watch = watch, .linger_ms = 5000,
        .log = "BMDS.log", .port = 27496, .topics = topics, .steps = names, .steps_topic = STEPS,
        .calls = 60, .bytes = 150000, .top = TOP_32,
    };
    return &h;
}

/* The game's numbers for its kinds of ammo, by our names (src/protocol.ts). 13 to 16 are not the player's. */
static const char *const kinds[] = {
    NULL, "9mm", "357", "bolt", "buckshot", "energy", "mp5grenade", "rocket", "frag", "satchel", "tripmine", "hornet", "snark",
};
#define KINDS (int)(sizeof kinds / sizeof *kinds)

static Client cl;
static Engine en;
static int knows_player;                /* the client is laid out as we know it */
static uint32_t client, engine;         /* where the two are in the game's memory */

/* ------------------------------------------------------------------ small things to tell */
static const char *stage = "";
static void status(const char *now) {
    if (!strcmp(now, stage)) return;
    plat_log("stage: %s", now);
    stage = now;
    Buf b = begin();
    put(&b, "\"stage\":\"%s\"", now);
    set(STATUS, &b);
}
static void place(const char *level) {
    Buf b = begin();
    if (level[0]) put(&b, "\"map\":"), put_text(&b, level);
    set(PLACE, &b);
}
static int refused; /* one line in the log for a run of values that make no sense */
static int refuse(const char *what, int value) {
    if (!refused) plat_log("refused: %s %d", what, value);
    refused = 1;
    return 0;
}

/* ------------------------------------------------------------------ the level */
/* 1: in a level, 0: not, -1: could not be read */
static int level_now(char name[LEVEL_N], uint32_t *channel, uint32_t *slot) {
    static uint8_t b[4096];
    uint32_t all[] = { en.state, en.slot, en.channel, en.level }, from = all[0], to = all[0];
    for (int i = 0; i < 4; i++) {
        uint32_t end = all[i] + (all[i] == en.level ? LEVEL_N : 4);
        if (all[i] < from) from = all[i];
        if (end > to) to = end;
    }
    if (to - from <= sizeof b) { /* they are parts of one thing: one read, so they belong together */
        if (!mem_read(engine + from, b, to - from)) return -1;
    } else {
        for (int i = 0; i < 4; i++) {
            if (!mem_read(engine + all[i], b + 64 * i, all[i] == en.level ? LEVEL_N : 4)) return -1;
            all[i] = 64u * (uint32_t)i;
        }
        from = 0;
    }
    if (g32(b + (all[0] - from)) != IN_LEVEL) return 0;
    *slot = g32(b + (all[1] - from)), *channel = g32(b + (all[2] - from));
    const uint8_t *s = b + (all[3] - from);
    uint32_t n = 0;
    for (; n < LEVEL_N && s[n]; n++) {
        char c = (char)(s[n] >= 'A' && s[n] <= 'Z' ? s[n] + 32 : s[n]);
        if (!(c >= 'a' && c <= 'z') && !(c >= '0' && c <= '9') && !strchr("_-./\\", c)) return refuse("a sign in the level's name", c);
        name[n] = c;
    }
    if (!n || n == LEVEL_N) return refuse("the length of the level's name", (int)n);
    name[n] = 0;
    return 1;
}
/* 1: the server is this very program, 0: it is another one, -1: not known. Asked every time: a new connection can get the
 * address of the old one. */
static int own_server(uint32_t channel) {
    static uint8_t b[0x4004];
    if (!channel || !mem_read(channel, b, en.remote + 4) || g32(b) != engine + en.channel_kind) return -1;
    return g32(b + en.remote) == 1;
}

/* ------------------------------------------------------------------ the player */
static uint32_t thing(uint32_t list, uint32_t i, uint32_t *serial) {
    uint8_t b[8];
    if (!mem_read(list + THING(i), b, sizeof b)) return 0;
    *serial = g32(b + 4);
    return g32(b);
}
static int kind_of(const uint8_t *w, const char *name, Buf *b) { /* -1: none, 0: one we have no name for */
    int k = (int32_t)g32(w);
    if (k < 0) return -1;
    if (k >= KINDS || !kinds[k]) return 0;
    put(b, "%s\"%s\":\"%s\"", b->n ? "," : "", name, kinds[k]);
    return k;
}
/* 0: no player there, or he could not be read, or what was read makes no sense */
static int player(uint32_t slot) {
    static uint8_t p[PLAYER_MAX];
    uint32_t list, serial, need = cl.active + 4;
    if (slot > 63 || !mem_u32(client + cl.list, &list) || !list) return 0;
    uint32_t me = thing(list, slot + 1, &serial);
    if (cl.suit + 1 > need) need = cl.suit + 1;
    if (cl.armour + 4 > need) need = cl.armour + 4;
    if (cl.ammo + 4 * AMMO_KINDS > need) need = cl.ammo + 4 * AMMO_KINDS;
    if (!me || need > sizeof p || !mem_read(me, p, need) || g32(p) != client + cl.player) return 0;

    int health = (int32_t)g32(p + cl.health), armour = cl.armour ? (int32_t)g32(p + cl.armour) : 0;
    if (health > 10000 || health < -100000) return refuse("health", health);
    if (armour < 0 || armour > 10000) return refuse("suit power", armour);
    if (p[cl.suit] > 1) return refuse("the suit", p[cl.suit]);
    for (int i = 0; i < AMMO_KINDS; i++) if (g32(p + cl.ammo + 4 * i) > 100000) return refuse("an ammo count", (int32_t)g32(p + cl.ammo + 4 * i));

    Buf b = begin(); /* the weapon in hand; empty hands leave it empty */
    uint32_t handle = g32(p + cl.active);
    if (handle != 0xFFFFFFFF) {
        uint8_t w[64];
        uint32_t from = cl.primary, to = cl.clip + 4;
        if (cl.secondary < from) from = cl.secondary;
        if (cl.clip < from) from = cl.clip;
        if (cl.primary + 4 > to) to = cl.primary + 4;
        if (cl.secondary + 4 > to) to = cl.secondary + 4;
        uint32_t at = thing(list, handle & cl.mask, &serial);
        if (at && serial == handle >> cl.shift) { /* else it was just given up */
            if (to - from > sizeof w || !mem_read(at + from, w, to - from)) return 0;
            int clip = (int32_t)g32(w + (cl.clip - from)), first = (int32_t)g32(w + (cl.primary - from)), second = (int32_t)g32(w + (cl.secondary - from));
            if (clip < -1 || clip > 10000) return refuse("a magazine", clip);
            if (first < -1 || first >= AMMO_KINDS || second < -1 || second >= AMMO_KINDS) return refuse("a kind of ammo", first);
            if (clip >= 0) put(&b, "\"clip\":%d", clip);
            int k = kind_of(w + (cl.primary - from), "type", &b);
            if (k <= 0) put(&b, "%s\"%s\":true", b.n ? "," : "", k ? "noAmmo" : "unnamed");
            kind_of(w + (cl.secondary - from), "altType", &b);
        }
    }
    put(&b, "%s\"stock\":{", b.n ? "," : "");
    for (int i = 1; i < KINDS; i++) put(&b, "%s\"%s\":%u", i > 1 ? "," : "", kinds[i], g32(p + cl.ammo + 4 * i));
    put(&b, "}");
    set(AMMO, &b);

    b = begin();
    put(&b, "\"health\":%d", health < 0 ? 0 : health);
    if (cl.armour) put(&b, ",\"armour\":%d", armour);
    put(&b, ",\"hev\":%s", p[cl.suit] ? "true" : "false");
    set(VITALS, &b);
    refused = 0;
    return 1;
}

static int starts(const char *s, const char *with) { return !strncmp(s, with, strlen(with)); }
static void no_player(void) { forget(VITALS), forget(AMMO); }

/* One look. 0 when the game could not be read, -1 when it is to be left alone from now on. */
static int look(void) {
    static uint32_t lost_at, unknown_at; /* since when a level had no player; since when its server was not known */
    char level[LEVEL_N];
    uint32_t channel, slot, now = plat_ms() | 1;
    int in = level_now(level, &channel, &slot);
    if (in < 0) return 0;
    if (!in) {
        no_player(), place(""), status("loading");
        lost_at = unknown_at = 0;
        return 1;
    }
    int own = own_server(channel);
    if (!own) return -1;
    if (own < 0) {
        if (!unknown_at) unknown_at = now;
        return now - unknown_at < LOST_MS; /* it may just be changing */
    }
    unknown_at = 0;
    step_to(LEVEL, 1, NULL);
    place(level);
    if (starts(level, "background")) { no_player(), status("menu"), lost_at = 0; return 1; }
    if (starts(level, "dm_") || starts(level, "gg_") || starts(level, "tdm_")) { no_player(), status("multiplayer"), lost_at = 0; return 1; }
    if (!knows_player) { status("playing"); return 1; }
    if (player(slot)) {
        lost_at = 0;
        step_to(PLAYER, 1, NULL);
        status("playing");
        return 1;
    }
    if (!lost_at) lost_at = now;
    if (now - lost_at >= LOST_MS) {
        no_player();
        step_to(PLAYER, 2, "the player was not found in the game's memory");
        status("playing"); /* the place is still told */
    } else if (now - lost_at >= 1500) no_player(), status("loading");
    return 1;
}

/* ------------------------------------------------------------------ finding the game */
static void hello(const char *version) {
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\"");
    if (version[0]) put(&b, ",\"game\":"), put_text(&b, version);
    set(HELLO, &b);
}
static void new_session(void) {
    no_player(), place("");
    refused = 0;
    session_new();
    hello("");
    steps_clear();
    stage = "";
    status("starting");
}
static void stop(const char *why) {
    plat_log("stopped reading: %s", why);
    no_player(), place("");
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps();
    status("stopped");
}
static void tell_version(void) {
    size_t n;
    uint8_t *f = file_whole("bms/steam.inf", 4096, &n);
    char v[24] = "";
    for (size_t i = 0; f && i + 13 < n; i++) {
        if (memcmp(f + i, "PatchVersion=", 13) || (i && f[i - 1] != '\n')) continue;
        for (size_t k = 0; k < sizeof v - 1 && i + 13 + k < n; k++) {
            uint8_t c = f[i + 13 + k];
            if (!(c >= '0' && c <= '9') && c != '.') break;
            v[k] = (char)c;
        }
        break;
    }
    free(f);
    hello(v);
}
/* Works out where things are, from the files on disk. The words why not, or NULL. */
static const char *client_layout(void) {
    size_t n;
    uint8_t *f = file_whole("bms/bin/client.dll", 64u << 20, &n);
    const char *why = f ? find_client(f, n, &cl) : "bms/bin/client.dll could not be read from disk";
    free(f);
    plat_log("client.dll: stamp %08x, %s", cl.stamp, why ? why : "laid out as expected");
    if (!why) plat_log("client.dll: list %x, handle %u bits; player: health %x ammo %x weapon %x suit %x armour %x; weapon: kinds %x %x magazine %x",
                       cl.list, cl.shift, cl.health, cl.ammo, cl.active, cl.suit, cl.armour, cl.primary, cl.secondary, cl.clip);
    return why;
}
static const char *engine_layout(void) {
    size_t n;
    uint8_t *f = file_whole("bin/engine.dll", 64u << 20, &n);
    const char *why = f ? find_engine(f, n, &en) : "bin/engine.dll could not be read from disk";
    free(f);
    plat_log("engine.dll: stamp %08x, %s", en.stamp, why ? why : "laid out as expected");
    if (!why) plat_log("engine.dll: state %x player %x level %x connection %x", en.state, en.slot, en.level, en.channel);
    return why;
}
static int same_program(uint32_t base, uint32_t stamp, uint32_t size) {
    uint32_t s, n;
    return base && mem_program(base, &s, &n) && s == stamp && n == size;
}

enum { NOT_YET, READY, GIVEN_UP };
/* One try to open the game, which is running. */
static int attach(uint32_t pid, int tries) {
    static const char *why_engine, *why_client;
    if (tries == 1) {
        tell_version();
        why_engine = engine_layout(), why_client = client_layout();
        if (why_engine) step_to(LEVEL, 2, why_engine);
        if (why_client) step_to(PLAYER, 2, why_client);
        knows_player = !why_client;
    }
    if (why_engine) { status("unsupported"); return GIVEN_UP; } /* nothing can be told without it */
    int open = plat_open_proven(pid); /* before anything else touches the game */
    if (!open && insecure_refused) {
        plat_log("the game is not read: %s", insecure_refused);
        step_to(ATTACHED, 2, insecure_refused);
        status("unsafe");
        return GIVEN_UP;
    }
    if (open && tries == 1) plat_log("game: it is the one started here, and runs with -insecure");
    engine = open ? (uint32_t)plat_module(pid, "engine.dll") : 0;
    client = engine ? (uint32_t)plat_module(pid, "client.dll") : 0;
    if (!engine || !client) {
        plat_close();
        if (tries < 30) return NOT_YET; /* the game may still be starting */
        step_to(ATTACHED, 2, "the game could not be opened for reading");
        stop("the game could not be opened for reading");
        return GIVEN_UP;
    }
    if (!same_program(engine, en.stamp, en.size) || (knows_player && !same_program(client, cl.stamp, cl.size))) {
        plat_close();
        if (tries < 30) return NOT_YET;
        step_to(ATTACHED, 2, "the running game is not the one on disk");
        stop("the running game is not the one on disk");
        return GIVEN_UP;
    }
    step_to(ATTACHED, 1, NULL);
    return READY;
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    uint32_t pid = 0, seen = 0, next = plat_ms();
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
            uint32_t p = plat_child();
            if (!p) p = plat_find(GAME_EXE); /* only to say that this one is not read */
            if (p != pid) {
                if (pid) new_session();
                pid = p, seen = now, tries = 0, over = 0;
                if (p) plat_log("game: it is running");
            }
            if (pid && !over && now - seen >= SETTLE_MS) {
                int got = attach(pid, ++tries);
                live = got == READY, over = got == GIVEN_UP, fails = 0;
                if (live) slow_from_now();
                else next = plat_ms() + 2000;
            }
        } else if (live && !over && (int32_t)(now - next) >= 0) {
            next = now + TICK_MS;
            int got = look();
            const char *why = got ? too_slow_look() : NULL;
            if (got > 0) fails = 0;
            else if (!got && ++fails >= 20 && plat_alive()) why = "the game's memory could not be read";
            if (got < 0) {
                plat_log("this server is not the game itself: the game is let go until its next start");
                no_player(), place(""), status("multiplayer");
                plat_close();
                live = 0, over = 1;
            } else if (why) over = 1, stop(why);
            if (rate_look(30000)) steps();
        }
        flush(link == 2);
        plat_sleep(25);
    }
}
