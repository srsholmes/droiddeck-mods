/* Reads FINAL FANTASY TACTICS - The Ivalice Chronicles from outside and tells the page about it. It only
 * ever reads, and only the places in addr.h. It copies a block and works on the copy, because every read
 * costs a call. What is a rule of the game (turn order, matches, evasion) is worked out by the page. */
#include "core.h"
#include "addr.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define EXPORTER "0.1.3"
#define GAME "FFT_enhanced.exe"
#define CLASSIC "FFT_classic.exe"
#ifndef SETTLE_MS
#define SETTLE_MS 10000u     /* the game's start is left alone */
#endif
#define PAID_MS 2000u        /* the experience is handed out, nobody has the turn and nothing moved for this long: it is over */
#define ODD_MS 3000u         /* a unit that makes no sense for this long is left out; until then the last state stays */
#define FIELD_MS 1000u
#define BATTLE_MS 250u
#define PARTY_MS 2000u

/* ------------------------------------------------------------------ reading */
static uint64_t base;                       /* where the game is loaded */

static int rd(uint32_t rva, void *out, uint32_t n) { return (uint64_t)rva + n <= PE_IMAGE_SIZE && mem_read(base + rva, out, n); }

/* ------------------------------------------------------------------ topics */
enum { HELLO, STEPS, PLACE, PARTY, BATTLE, NTOPICS };
/* ------------------------------------------------------------------ what worked so far */
enum { ATTACHED, BUILD, CREW, FIGHT, NSTEPS };

const Helper *helper(void) {
    static const char *const watch[] = { "FFT_enhanced.exe", "FFT_classic.exe", NULL };
    static const char *const topics[] = { "hello", "steps", "scene", "party", "battle", NULL };
    static const char *const names[] = { "attached", "build", "party", "battle", NULL };
    static const Helper h = {
        .title = "FINAL FANTASY TACTICS", .version = EXPORTER, .starter = "FFT_enhanced.exe", .game = "FFT_enhanced.exe", .watch = watch,
        .linger_ms = 15000, /* going from one version to the other leaves a gap */
        .log = "FFTDS.log", .port = 27464,
        .topics = topics, .steps = names, .steps_topic = STEPS, .calls = 50, .bytes = 200000, .top = TOP_64,
    };
    return &h;
}

/* ------------------------------------------------------------------ where the game is */
static const char *where = "launcher";      /* the scene as last told */
static void scene(const char *now) {
    if (strcmp(now, where)) plat_log("scene: %s", now);
    where = now;
    Buf b = begin();
    put(&b, "\"at\":\"%s\"", now);
    set(PLACE, &b);
}

static void put_gender(Buf *b, uint8_t g) {
    const char *w = g & 0x20 ? "monster" : g & 0x80 ? "male" : g & 0x40 ? "female" : NULL;
    if (w) put(b, ",\"gender\":\"%s\"", w);
}
static unsigned cap(unsigned v, unsigned most) { return v > most ? most : v; }

/* ------------------------------------------------------------------ the roster */
static uint8_t crew[NMEMBERS * MEMBER], crew_twin[NMEMBERS * MEMBER];
static uint32_t crew_sum;                   /* experience and JP of everyone; it grows when a battle is settled */
static int crew_n;

/* whether both copies agree in what is used here: the game may be writing */
static int crew_agrees(void) {
    static const struct { short at, n; } part[] = { { 0, 3 }, { 4, 1 }, { 6, 1 }, { 0x1C, 4 }, { 0x32, 3 * NJOBS }, { 0x80, 2 * NJOBS }, { 0xAE, 2 * NJOBS }, { 0x230, 2 } };
    for (int i = 0; i < NMEMBERS; i++)
        for (size_t k = 0; k < sizeof part / sizeof *part; k++)
            if (memcmp(crew + i * MEMBER + part[k].at, crew_twin + i * MEMBER + part[k].at, (size_t)part[k].n)) return 0;
    return 1;
}
static void party(void) {
    uint8_t g[4];
    if (!rd(ROSTER, crew, sizeof crew) || !rd(ROSTER, crew_twin, sizeof crew_twin) || !crew_agrees()) return;
    Buf b = begin();
    int n = 0;
    uint32_t sum = 0;
    if (rd(GIL, g, 4) && g32(g) < 1000000000u) put(&b, "\"gil\":%u,", g32(g));
    put(&b, "\"members\":[");
    for (int i = 0; i < NMEMBERS; i++) {
        const uint8_t *m = crew + i * MEMBER;
        if (m[1] == 0xFF || !m[2] || !m[0x1D] || m[0x1D] > 99) continue;
        put(&b, "%s{\"place\":%d,\"who\":%u,\"job\":%u,\"level\":%u,\"brave\":%u,\"faith\":%u", n++ ? "," : "", i, m[0], m[2], m[0x1D], cap(m[0x1E], 100), cap(m[0x1F], 100));
        put_gender(&b, m[4]);
        if (g16(m + 0x230)) put(&b, ",\"name\":%u", g16(m + 0x230));
        if (m[6] >> 4 <= 12) put(&b, ",\"sign\":%u", m[6] >> 4);
        sum = sum * 31 + m[0x1C] + 100u * m[0x1D];
        if (!(m[4] & 0x20)) {
            put(&b, ",\"jobs\":[");
            for (int j = 0; j < NJOBS; j++) {
                const uint8_t *l = m + 0x32 + 3 * j;
                uint32_t total = g16(m + 0xAE + 2 * j);
                put(&b, "%s{\"jp\":%u,\"total\":%u,\"learned\":%u}", j ? "," : "", g16(m + 0x80 + 2 * j), total, (uint32_t)l[0] << 16 | (uint32_t)l[1] << 8 | l[2]);
                sum = sum * 31 + total;
            }
            put(&b, "]");
        }
        put(&b, "}");
    }
    put(&b, "]");
    crew_sum = sum, crew_n = n;
    if (n) set(PARTY, &b), step_to(CREW, 1, NULL);
    else forget(PARTY);
}

/* ------------------------------------------------------------------ the battle */
static const char *const STATUS[40] = {
    NULL, "crystal", "ko", "undead", "charging", "jumping", "defending", "performing",
    "stone", "traitor", "blind", "confused", "silenced", "vampire", NULL, "chest",
    "oil", "floating", "reraise", "invisible", "berserk", "chicken", "toad", "critical",
    "poison", "regen", "protect", "shell", "haste", "slow", "stop", "wall",
    "faith", "atheist", "charm", "sleep", "immobile", "disabled", "reflect", "doom",
};
static const char *const ELEMENT[8] = { "fire", "lightning", "ice", "wind", "earth", "water", "holy", "dark" };

static uint8_t blk[BLOCK], twin[BLOCK];
#define PLACE_OF(i) (blk + (UNITS - FLAG) + (i) * UNIT)

static int there(const uint8_t *u) { return u[1] != 0xFF && g16(u + 0x32) && u[0x29] && u[0x29] <= 99; }
static int sane(const uint8_t *u) { return there(u) && g16(u + 0x30) <= g16(u + 0x32); }
static int upright(const uint8_t *u) { return sane(u) && g16(u + 0x30) && !(u[0x61] & 0x60) && !(u[0x62] & 0x81); }
static int enemy(const uint8_t *u) { return (u[5] & 0x30) != 0; }

/* The fields the page gets, so that nothing else (animation, for one) counts as a change. */
static uint32_t mark(void) {
    static const struct { short at, n; } part[] = { { 0, 10 }, { 0x1A, 14 }, { 0x29, 29 }, { 0x46, 12 }, { 0x61, 5 }, { 0x76, 4 }, { 0x97, 1 }, { 0x99, 1 }, { 0x18D, 1 }, { 0x1A2, 2 }, { 0x1B8, 3 }, { 0x1F9, 1 }, { 0x1FC, 2 } };
    uint32_t sum = 2166136261u;
    for (int i = 0; i < NUNITS; i++)
        for (size_t k = 0; k < sizeof part / sizeof *part; k++)
            for (int j = 0; j < part[k].n; j++) sum = (sum ^ PLACE_OF(i)[part[k].at + j]) * 16777619u;
    return sum;
}

static void put_bits(Buf *b, const char *name, const char *const *word, const uint8_t *bits, int n) {
    int some = 0;
    put(b, ",\"%s\":[", name);
    for (int i = 0; i < n; i++)
        if ((bits[i / 8] >> (7 - i % 8)) & 1 && word[i]) put(b, "%s\"%s\"", some++ ? "," : "", word[i]);
    put(b, "]");
}

static void put_unit(Buf *b, int slot, const uint8_t *u) {
    put(b, "{\"slot\":%d,\"who\":%u,\"job\":%u,\"side\":\"%s\",\"yours\":%s", slot, u[0], u[3], enemy(u) ? "enemy" : "ally", !enemy(u) && u[5] & 8 ? "true" : "false");
    if (g16(u + 0x1FC)) put(b, ",\"name\":%u", g16(u + 0x1FC));
    put_gender(b, u[6]);
    if (g16(u + 8) >> 12 <= 12) put(b, ",\"sign\":%u", g16(u + 8) >> 12);
    put(b, ",\"level\":%u,\"hp\":%u,\"maxHp\":%u,\"mp\":%u,\"maxMp\":%u,\"speed\":%u,\"ct\":%u", u[0x29], g16(u + 0x30), g16(u + 0x32), g16(u + 0x34), g16(u + 0x36), u[0x40], u[0x41]);
    if (u[0x1F9] & 4) put(b, ",\"next\":true");
    put_bits(b, "status", STATUS, u + 0x61, 40);
    put(b, ",\"evade\":{\"body\":%u,\"accessory\":%u,\"right\":%u,\"left\":%u,\"parryRight\":%u,\"parryLeft\":%u,\"parry\":%s}", cap(u[0x4B], 100), cap(u[0x48], 100), cap(u[0x49], 100), cap(u[0x4A], 100),
        cap(u[0x46], 100), cap(u[0x47], 100), u[0x97] & 0x40 ? "true" : "false");
    put(b, ",\"sure\":%s", u[0x99] & 1 ? "true" : "false");
    put_bits(b, "absorbs", ELEMENT, u + 0x76, 8);
    put_bits(b, "cancels", ELEMENT, u + 0x77, 8);
    put_bits(b, "halves", ELEMENT, u + 0x78, 8);
    put_bits(b, "weak", ELEMENT, u + 0x79, 8);
    put(b, ",\"wears\":[");
    int some = 0;
    for (int i = 0; i < 7; i++) {
        uint32_t item = g16(u + 0x1A + 2 * i);
        if (item && item != 0xFF && item <= LAST_ITEM) put(b, "%s%u", some++ ? "," : "", item);
    }
    put(b, "]");
    if (u[0x61] & 0x0C && u[0x18D] != 0xFF) {
        uint32_t ability = g16(u + 0x1A2);
        put(b, ",\"casting\":{\"ticks\":%u", u[0x18D]);
        if (ability && ability < 512) put(b, ",\"ability\":%u", ability);
        put(b, "}");
    }
    put(b, "}");
}

static int fighting, over, was_odd;                  /* over: this battle has ended, though its units stay in memory */
static uint32_t seen, changed_at, was_flag, was_left, crew_before, odd_since;

static void no_battle(const char *why) {
    if (fighting) plat_log("battle: over, %s", why);
    fighting = 0, over = 1;
    Buf b = begin();
    put(&b, "\"active\":false");
    set(BATTLE, &b);
}

/* 1: read; 0: the game was writing or it makes no sense, the last state stays; -1: can't be read */
static int fight(void) {
    uint8_t l[4];
    if (!rd(LEFT, l, 4) || !rd(FLAG, blk, BLOCK) || !rd(FLAG, twin, BLOCK)) return -1;
    uint32_t left = g32(l), before = was_left;
    was_left = left;
    if (left != before) {
        static int lines;
        if (lines++ < 100) plat_log("battle: left %u, was %u", left, before);
    }
    if (left) { no_battle("the game has left the battlefield"); return 1; }
    if (before) {           /* it starts just now: the units may still be those of the last one */
        over = 0, seen = 0;
        return 1;
    }
    if (memcmp(blk, twin, BLOCK)) {
        /* what nobody shows may move on */
        uint32_t one = mark();
        memcpy(blk, twin, BLOCK);
        if (one != mark()) return 0;
    }
    uint32_t now = plat_ms(), flag = g32(blk), sum = mark();
    int mine = 0, theirs = 0, turns = 0, acting = -1, odd = 0;
    for (int i = 0; i < NUNITS; i++) odd |= there(PLACE_OF(i)) && !sane(PLACE_OF(i));
    if (!odd || !was_odd) odd_since = now;
    was_odd = odd;
    if (odd && now - odd_since < ODD_MS) return 0;
    for (int i = 0; i < NUNITS; i++) {
        const uint8_t *u = PLACE_OF(i);
        if (!sane(u)) continue;
        if (u[0x1B8] == 1) turns++, acting = i;
        if (upright(u)) { if (enemy(u)) theirs++; else mine++; }
    }
    if (turns > 1) return 0;
    if (sum != seen) seen = sum, changed_at = now, over = over && !(mine && theirs);
    if (flag != was_flag) {
        static int lines;
        if (lines++ < 100) plat_log("battle: flag %u, was %u", flag, was_flag);
        if (was_flag == 1) no_battle("the random encounter's flag is gone");
        was_flag = flag;
    }
    if (!mine || !theirs) { no_battle("one side has nobody standing"); return 1; }
    if (over) return 1;
    uint32_t still = now - changed_at;
    if (!fighting) {
        /* story scenes put the units in place long before the fight: it has begun when somebody gets a turn */
        if (!turns) return 1;
        fighting = 1, crew_before = crew_sum;
        plat_log("battle: %d of yours, %d enemies, flag %u", mine, theirs, flag);
    }
    if (!crew_before) crew_before = crew_sum; /* the roster was not read yet */
    /* quiet alone proves nothing: people talk in the middle of a battle, and big spells take their time */
    if (!turns && crew_sum != crew_before && still >= PAID_MS) { no_battle("the experience is handed out"); return 1; }
    Buf b = begin();
    put(&b, "\"active\":true,\"units\":[");
    int n = 0;
    for (int i = 0; i < NUNITS; i++)
        if (sane(PLACE_OF(i))) { if (n++) put(&b, ","); put_unit(&b, i, PLACE_OF(i)); }
    put(&b, "]");
    if (acting >= 0) put(&b, ",\"acting\":%d", acting);
    if (still >= 30000) put(&b, ",\"quiet\":%u", still / 30000 * 30);
    set(BATTLE, &b);
    step_to(FIGHT, 1, NULL);
    return 1;
}

static void phase(void) {                   /* only for the log of the first tests */
    static uint32_t was = ~0u, lines;
    uint8_t p[4];
    if (lines < 200 && rd(PHASE, p, 4) && g32(p) != was) was = g32(p), lines++, plat_log("turn routine: step %u", was);
}

/* ------------------------------------------------------------------ one look at the game */
static int fails, stopped;

static void stop(const char *why) {
    stopped = 1, fighting = 0;
    plat_log("stopped reading: %s", why);
    forget(PARTY), forget(BATTLE);
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps();
    scene("stopped");
}

/* how long until the next look */
static uint32_t tick(void) {
    static uint32_t crew_at;
    if (!crew_n || plat_ms() - crew_at >= PARTY_MS) crew_at = plat_ms(), party();
    int read = fight();
    if (read < 0) {
        if (++fails >= 3 && plat_alive()) step_to(FIGHT, 2, "the game's memory could not be read"), stop("the game's memory could not be read");
        return FIELD_MS;
    }
    fails = 0;
    if (fighting) phase();
    scene(fighting ? "battle" : crew_n ? "world" : "title");
    return fighting ? BATTLE_MS : FIELD_MS;
}

/* ------------------------------------------------------------------ finding the game */
static void new_session(void) {
    forget(PLACE), forget(PARTY), forget(BATTLE);
    session_new();
    fails = stopped = fighting = over = crew_n = 0, seen = was_flag = was_left = crew_sum = 0, was_odd = 0;
    steps_clear();
}

/* 1 the known build, 0 another, -1 its memory can't be read, -2 its program file can't be */
static int same_build(void) {
    uint32_t stamp, size;
    if (!mem_program(base, &stamp, &size)) return -1;
    int known = stamp == PE_TIMESTAMP && size == PE_IMAGE_SIZE;
    plat_log("game: %s", known ? "the known build, " BUILD_NAME : "an unknown build");
    size_t n;
    uint8_t *exe = file_whole(GAME, 64u << 20, &n);
    if (!exe) { plat_log("find: the program file could not be read"); return -2; }
    int bad = find_check(exe, n);
    free(exe);
    if (known && bad) plat_log("find: %d patterns failed; nothing is read", bad);
    return known && !bad;
}

/* Whether the game brings this file. Only looked for; the page reads it. */
static int has(const char *path) {
    void *f = plat_file(path);
    if (f) plat_file_close(f);
    return f != NULL;
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    (void)game_dir, (void)own_dir, (void)again;

    uint32_t pid = 0, first = 0, look = plat_ms(), next = look;
    int live = 0, tries = 0, was = 0;
    new_session();
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\",\"build\":\"" BUILD_NAME "\"");
    int texts = has("data/enhanced/0004.en.pac"), pictures = has("data/enhanced/0008.pac");
    if (texts && pictures) put(&b, ",\"archives\":true");
    else {
        put(&b, ",\"missing\":[%s%s%s]", texts ? "" : "\"names\"", texts || pictures ? "" : ",", pictures ? "" : "\"portraits\"");
        plat_log("archives: English texts %s, pictures %s", texts ? "found" : "missing", pictures ? "found" : "missing");
    }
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
            uint32_t p = plat_find(GAME);
            if (p != pid) {
                if (pid) new_session();
                pid = p, first = now, tries = 0;
                if (p) plat_log("game: " GAME " is running");
            }
            if (!pid) scene(plat_find(CLASSIC) ? "classic" : "launcher");
            else if (step[ATTACHED] == 2) scene("stopped");
            else if (step[BUILD] == 2) scene("unsupported");
            else if (now - first < SETTLE_MS) scene("starting");
            else if (!(base = plat_module(pid, GAME)) || !plat_open(pid)) {
                if (++tries >= 3) step_to(ATTACHED, 2, "the game could not be opened for reading");
            } else {
                int same = same_build();
                if (same < 0) {
                    plat_close();
                    if (++tries >= 3) step_to(ATTACHED, 2, same == -2 ? "the game's program file could not be read" : "the game's memory could not be read");
                } else {
                    step_to(ATTACHED, 1, NULL);
                    if (same) step_to(BUILD, 1, NULL), live = 1, next = plat_ms();
                    else step_to(BUILD, 2, "this version of the game is not known"), plat_close();
                }
            }
        }
        if (live && !stopped && (int32_t)(now - next) >= 0) {
            next = now + tick();
            const char *why = stopped ? NULL : too_slow_look(); /* tick() may have stopped it */
            if (why) stop(why);
        }
        if (rate_look(10000)) steps();
        flush(link == 2);
        plat_sleep(50);
    }
    plat_close();
}
