/* The Boost page: the game's own boosters, and switches its makers left in. They are numbers in the running game, so they are as usual again after each start. Nothing is written unless it was tapped, and what
 * is on is read back from the game, whoever switched it. Where the switches are and what they do was learnt from
 * Kaldaien's UnX, no code of it is used; AP for everybody follows RetroWave64's Recomp (MIT, runtime/host/ffx_turbo.c). See NOTICES.md. */
#include "core.h"
#include "addr.h"
#include <stdio.h>
#include <string.h>

/* what the page looks at, in as few reads as it takes */
static struct { uint32_t at, n; uint8_t is[0x130]; } LOOK[] = {
    { .at = DEBUG_FLAGS, .n = DEBUG_N }, { .at = ENCOUNT_MODE, .n = 4 }, { .at = SPEED, .n = 4 },
    { .at = SUPERCHARGE, .n = TIME_STOP + 1 - SUPERCHARGE }, { .at = AUTO_BATTLE, .n = 4 }, { .at = AL_BHED, .n = 4 },
};
/* n: how many bytes it has */
static const struct { const char *name; uint32_t at; uint8_t n; } SWITCH[] = {
    { "auto", AUTO_BATTLE, 4 }, { "charge", SUPERCHARGE, 4 }, { "albhed", AL_BHED, 4 }, { "stop", TIME_STOP, 1 },
    { "safe", DEBUG_FLAGS + 0x01, 1 }, { "sensor", DEBUG_FLAGS + 0x1D, 1 }, { "overdrive", DEBUG_FLAGS + 0x14, 1 },
    { "critical", DEBUG_FLAGS + 0x15, 1 }, { "rare", DEBUG_FLAGS + 0x19, 1 }, { "ap", DEBUG_FLAGS + 0x1A, 1 },
    { "gil", DEBUG_FLAGS + 0x1B, 1 }, { "foes", DEBUG_FLAGS + 0x02, 1 }, { "foesSafe", DEBUG_FLAGS + 0x00, 1 },
    { "camera", DEBUG_FLAGS + 0x04, 1 },
};
static const struct { const char *name; uint32_t at; } DEAL[] = {
    { "1", DEBUG_FLAGS + 0x16 }, { "10000", DEBUG_FLAGS + 0x17 }, { "99999", DEBUG_FLAGS + 0x18 },
};
static const char *const SPEEDS[] = { "1", "2", "4" };
static const char *const FIGHTS[] = { "none", "normal", "often" };
#define COUNT(a) (sizeof(a) / sizeof *(a))

static int everyone; /* "everyone": those who did not act earn AP too. No switch of the game: kept up in each fight */

static int frozen;   /* Stop time was tapped on */

void boost_forget(void) { everyone = frozen = 0; }

static uint64_t va(uint32_t base, uint32_t address) { return (uint64_t)base + (address - IMAGE_BASE); }

static int flip(uint32_t base, uint32_t at, uint8_t n, int on) {
    uint32_t is = 0, to = (uint32_t)on;
    return mem_read((uint32_t)va(base, at), &is, n) && (is == to || plat_write(va(base, at), &to, n));
}

/* one of the game's numbers, from 0 up; hands off when it holds something else */
static int pick(uint32_t base, uint32_t at, uint32_t to, uint32_t count) {
    uint32_t is;
    return mem_u32((uint32_t)va(base, at), &is) && is < count && plat_write(va(base, at), &to, 4);
}

/* what an address held at the last look */
static uint32_t held(uint32_t at, uint8_t n) {
    uint32_t is = 0;
    for (unsigned i = 0; i < COUNT(LOOK); i++)
        if (at >= LOOK[i].at && at + n <= LOOK[i].at + LOOK[i].n) memcpy(&is, LOOK[i].is + (at - LOOK[i].at), n);
    return is;
}

int boost_do(char *line, uint32_t base) {
    const char *args;
    char is[64];
    int good = -1;
    if ((args = link_args(line, "fights"))) {
        for (uint32_t i = 0; i < COUNT(FIGHTS); i++) {
            snprintf(is, sizeof is, "{\"mode\":\"%s\"}", FIGHTS[i]);
            if (!strcmp(args, is)) good = pick(base, ENCOUNT_MODE, i, COUNT(FIGHTS));
        }
    } else if ((args = link_args(line, "speed"))) {
        for (uint32_t i = 0; i < COUNT(SPEEDS); i++) {
            snprintf(is, sizeof is, "{\"times\":%s}", SPEEDS[i]);
            if (!strcmp(args, is)) good = pick(base, SPEED, i, COUNT(SPEEDS));
        }
    } else if ((args = link_args(line, "deal"))) {
        int usual = !strcmp(args, "{\"damage\":\"usual\"}"), which = -1;
        for (unsigned i = 0; i < COUNT(DEAL); i++) {
            snprintf(is, sizeof is, "{\"damage\":\"%s\"}", DEAL[i].name);
            if (!strcmp(args, is)) which = (int)i;
        }
        if (usual || which >= 0) {
            good = 1;
            for (unsigned i = 0; i < COUNT(DEAL); i++) good &= (int)i == which || flip(base, DEAL[i].at, 1, 0); /* never two at once */
            if (which >= 0) good &= flip(base, DEAL[which].at, 1, 1);
        }
    } else if ((args = link_args(line, "boost"))) {
        for (int on = 0; on < 2; on++) {
            for (unsigned i = 0; i < COUNT(SWITCH); i++) {
                snprintf(is, sizeof is, "{\"name\":\"%s\",\"on\":%s}", SWITCH[i].name, on ? "true" : "false");
                if (!strcmp(args, is)) {
                    good = flip(base, SWITCH[i].at, SWITCH[i].n, on);
                    if (SWITCH[i].at == TIME_STOP) frozen = on;
                }
            }
            snprintf(is, sizeof is, "{\"name\":\"everyone\",\"on\":%s}", on ? "true" : "false");
            if (!strcmp(args, is)) everyone = on, good = 1;
        }
    }
    if (good < 0) return 0;
    plat_log("boost: %s%s", args, good ? "" : " could not be done");
    return 1;
}

void boost_unfreeze(uint32_t base) {
    if (frozen) frozen = 0, plat_log("boost: time %s", flip(base, TIME_STOP, 1, 0) ? "runs again" : "could not be started again");
}

/* The game adds up a fight's AP for everybody and at its end takes it back from who did not act. */
static void share(uint32_t base) {
    uint8_t state[6 * 0x94 + 1], marks[AP_EARNS + 7 - AP_LISTED];
    static const uint8_t listed = 2, earns = 1;
    if (!mem_read((uint32_t)va(base, PLY_STATE), state, sizeof state) || !mem_read((uint32_t)va(base, AP_LISTED), marks, sizeof marks)) return;
    for (uint32_t i = 0; i < 7; i++) { /* Tidus to Rikku */
        if (!state[i * 0x94] || state[i * 0x94] == 0x10) continue;
        if (!marks[i]) plat_write(va(base, AP_LISTED + i), &listed, 1);
        if (!marks[AP_EARNS - AP_LISTED + i]) plat_write(va(base, AP_EARNS + i), &earns, 1);
    }
}

int boost_look(Buf *b, uint32_t base, int fight) {
    for (unsigned i = 0; i < COUNT(LOOK); i++) if (!mem_read((uint32_t)va(base, LOOK[i].at), LOOK[i].is, LOOK[i].n)) return 0;
    if (fight && everyone) share(base);
    uint32_t fights = held(ENCOUNT_MODE, 4), speed = held(SPEED, 4);
    const char *deal = "usual";
    for (unsigned i = 0; i < COUNT(DEAL); i++) if (held(DEAL[i].at, 1)) deal = DEAL[i].name;
    if (speed < COUNT(SPEEDS)) put(b, "\"speed\":%s,", SPEEDS[speed]);
    if (fights < COUNT(FIGHTS)) put(b, "\"fights\":\"%s\",", FIGHTS[fights]);
    put(b, "\"deal\":\"%s\",\"on\":[", deal);
    int n = 0;
    for (unsigned i = 0; i < COUNT(SWITCH); i++) {
        uint32_t is = held(SWITCH[i].at, SWITCH[i].n);
        if (is && is != ~0u) put(b, "%s\"%s\"", n++ ? "," : "", SWITCH[i].name);
    }
    if (everyone) put(b, "%s\"everyone\"", n ? "," : "");
    put(b, "]");
    return 1;
}
