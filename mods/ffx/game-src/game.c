/* Reads Final Fantasy X from outside and tells the page about it. It only ever reads.
 *
 * How the game keeps its battle, mini-map and treasures was learnt from RetroWave64's Recomp
 * (runtime/host/ffx_hud.c and ffx_map.c, MIT); worker(), marker(), the mesh walk and treasures()
 * below follow its code. See NOTICES.md. The difference: that code runs inside the game, this
 * copies blocks from another process and reads only the copies, because every read costs a call. */
#include "core.h"
#include "addr.h"
#include <math.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define EXPORTER "0.1.5"
#ifndef SETTLE_MS
#define SETTLE_MS 10000u     /* the game's start is left alone */
#endif
#define FIELD_MS 500u
#define BATTLE_MS 250u
#define SEND_MS 500u         /* a topic goes out at most twice a second */
#define BEAT_MS 2000u
#define MAX_LINE (512u << 10)
/* The plan's budget is 200 calls and 1 MB a second; it is kept in every half second. */
#define WIN_MS 500u
#define WIN_CALLS 100u
#define WIN_BYTES 500000u
#define CHUNK 65536u
/* A read may hold up the game while it lasts, so what counts is the share of the time spent in reads:
 * over a tenth for two windows in a row, or over half of one, and the reading stops for good. */
#define SLOW_WINDOW_MS 5000u
#define SLOW_PERCENT 10u
#define FROZEN_PERCENT 50u
#define BATTLE_AGAIN_MS 3000u /* after a battle could not be read: the pause before each new try */
#define BATTLE_OLD_MS 3000u  /* a battle not confirmed for this long is no longer shown */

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
static void put_num(Buf *b, float f) { /* one decimal, no trailing .0 */
    long k = lroundf(f * 10);
    if (k % 10) put(b, "%s%ld.%ld", k < 0 ? "-" : "", labs(k) / 10, labs(k) % 10);
    else put(b, "%ld", k / 10);
}

static uint32_t g8(const uint8_t *p) { return p[0]; }
static uint32_t g16(const uint8_t *p) { return p[0] | (uint32_t)p[1] << 8; }
static uint32_t g32(const uint8_t *p) { return g16(p) | g16(p + 2) << 16; }
static float gf(const uint8_t *p) { float f; uint32_t v = g32(p); memcpy(&f, &v, 4); return isfinite(f) ? f : 0; }

/* The game's own letters to ASCII, its colour codes dropped. */
static const char *words(const uint8_t *s, size_t max) {
    static char out[4][72];
    static int turn;
    static const char punct[] = " !\"#$%&'()*+,-./:;<=>?";
    char *o = out[turn++ & 3];
    size_t n = 0;
    for (size_t i = 0; i < max && s[i] && n < 71; i++) {
        uint8_t c = s[i];
        if (c >= 0x30 && c <= 0x39) o[n++] = (char)('0' + c - 0x30);
        else if (c >= 0x3A && c <= 0x4F) o[n++] = punct[c - 0x3A];
        else if (c >= 0x50 && c <= 0x69) o[n++] = (char)('A' + c - 0x50);
        else if (c >= 0x70 && c <= 0x89) o[n++] = (char)('a' + c - 0x70);
        else if (c == 0x03) o[n++] = ' ';
        else if (c >= 0x07 && c < 0x30) i++;
    }
    o[n] = 0;
    return o;
}

/* ------------------------------------------------------------------ reading */
static uint32_t base;                       /* where FFX.exe is */
static uint32_t win_at, win_calls, win_bytes, total_calls, total_bytes, total_ms, worst_ms, stat_at;
static uint32_t slow_at, slow_ms;            /* the window the reads are timed in, and how long they took in it */
static int ok(uint32_t va) { return va >= 0x10000u; }
static uint32_t at(uint32_t address) { return base + (address - IMAGE_BASE); }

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
enum { HELLO, STEPS, PLACE, ART, PARTY, MAP, CHESTS, HERE, SEEN, BATTLE, NTOPICS };
static const char *const TOPIC[NTOPICS] = { "hello", "steps", "scene", "art", "party", "map", "chests", "here", "seen", "battle" };
static struct { char *body; size_t n, cap; uint32_t sent_at; int dirty, sent; } topic[NTOPICS];
static char session[24];
static uint32_t seq, last_line;
static char *scratch;

static Buf begin(void) { Buf b = { scratch, 0, MAX_LINE - 200 }; return b; }
static void set(int t, const Buf *b) {
    if (b->n >= b->cap) { plat_log("%s: too long, not sent", TOPIC[t]); return; }
    if (topic[t].body && topic[t].n == b->n && !memcmp(topic[t].body, b->p, b->n)) return;
    if (topic[t].cap < b->n + 1) {
        char *p = realloc(topic[t].body, b->n + 1);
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
    if (now - last_line >= BEAT_MS) line("beat", NULL, 0);
}

/* ------------------------------------------------------------------ what worked so far */
enum { ATTACHED, BUILD, SAVE, FIGHT, MESH, NSTEPS };
static const char *const STEP[NSTEPS] = { "attached", "build", "save", "battle", "map" };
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

/* ------------------------------------------------------------------ the state that is copied */
static uint8_t blk[BLK_N], fighters[NPARTY * REC], foes[NENEMY * REC], ctrl[0x4C];
#define B(a) (blk + ((a) - BLK_LO))
static const char *where = "launcher";      /* the scene as last told */
static uint32_t room;
static char area[72];

static void scene(const char *now) {
    if (strcmp(now, where)) plat_log("scene: %s", now);
    where = now;
    Buf b = begin();
    put(&b, "\"at\":\"%s\"", now);
    if (!strcmp(now, "field") || !strcmp(now, "battle") || !strcmp(now, "menu")) {
        put(&b, ",\"room\":%u,\"story\":%u", room, g16(B(SAVE_DATA) + 0xBEC));
        if (area[0]) put(&b, ",\"area\":"), put_text(&b, area);
    }
    set(PLACE, &b);
}

/* the area's name as the save screen gives it */
static void area_name(void) {
    static uint32_t of = ~0u, from;
    const uint8_t *s = B(SAVE_DATA);
    uint32_t id = g16(s + (g8(s + 0xD6) ? 0xD4 : 0x0E)), dic, t;
    uint8_t h[4], text[72];
    if (id == of && from == base && area[0]) return;
    area[0] = 0;
    if (!rd32(at(MACRO_DIC), &dic) || !ok(dic) || !rd32(dic + 0x2C, &t) || !ok(t) || !rd(t, h, 2) || id >= g16(h) >> 2) return;
    if (!rd(t + 4 * id, h, 2)) return;
    memset(text, 0, sizeof text);
    if (!rd(t + g16(h), text, 64)) return;
    snprintf(area, sizeof area, "%s", words(text, 64));
    if (!strcmp(area, "None")) area[0] = 0; /* what the game calls it while an area is loading */
    of = id, from = base;
}

/* ------------------------------------------------------------------ the party */
static const uint8_t SPELL[] = { 63, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76 }; /* rows of command.bin with an element */

/* left out while the game has none */
static void name(Buf *b, uint32_t id) {
    const char *is = words(B(NAMES) + id * 0x14, 0x14);
    if (is[0]) put(b, ",\"name\":"), put_text(b, is);
}

static void party(void) {
    Buf b = begin();
    int n = 0;
    put(&b, "\"primers\":%u,\"members\":[", g32(B(SAVE_PRIMERS)) & 0x3FFFFFF);
    for (int k = 0; k < 8; k++) {
        uint32_t id = g8(B(SAVE_PARTY) + k);
        if (id >= 8) continue;
        const uint8_t *r = B(PLY_SAVE) + id * PLY_REC;
        uint32_t hp = g32(r + 0x1C), mp = g32(r + 0x20), mhp = g32(r + 0x24), mmp = g32(r + 0x28);
        if (!mhp || mhp > 99999 || hp > mhp || mmp > 9999 || mp > mmp) continue;
        put(&b, "%s{\"slot\":%u", n++ ? "," : "", id);
        name(&b, id);
        put(&b, ",\"front\":%s,\"hp\":%u,\"maxHp\":%u,\"mp\":%u,\"maxMp\":%u,\"spells\":[", k < 3 ? "true" : "false", hp, mhp, mp, mmp);
        for (unsigned i = 0, m = 0; i < sizeof SPELL; i++)
            if (r[0x3E + (SPELL[i] >> 3)] >> (SPELL[i] & 7) & 1) put(&b, "%s%u", m++ ? "," : "", SPELL[i]);
        put(&b, "]}");
    }
    put(&b, "]");
    if (n) set(PARTY, &b), step_to(SAVE, 1, NULL);
}

/* ------------------------------------------------------------------ battle */
static int battle_fails, foe_lines;
static uint32_t battle_again, battle_good, foes_logged;
static uint32_t battle_sig[2 + 32 + 1];

static void elements(Buf *b, const char *key, uint32_t bits) {
    static const char *const name[] = { "fire", "ice", "thunder", "water", "holy" };
    int n = 0;
    put(b, ",\"%s\":[", key);
    for (int i = 0; i < 5; i++) if (bits >> i & 1) put(b, "%s\"%s\"", n++ ? "," : "", name[i]);
    put(b, "]");
}
static void statuses(Buf *b, const uint8_t *r) {
    static const char *const lasting[] = { "ko", "zombie", "petrify", "poison", "powerBreak", "magicBreak", "armorBreak", "mentalBreak",
                                           "confuse", "berserk", "provoke", "threaten" };
    static const char *const timed[] = { "sleep", "silence", "darkness", "shell", "protect", "reflect", "nulTide", "nulBlaze", "nulShock",
                                         "nulFrost", "regen", "haste", "slow" };
    int n = 0;
    put(b, ",\"status\":[");
    for (int i = 0; i < 12; i++) if (g16(r + 0x606) >> i & 1) put(b, "%s\"%s\"", n++ ? "," : "", lasting[i]);
    for (int i = 0; i < 13; i++) if (r[0x608 + i]) put(b, "%s\"%s\"", n++ ? "," : "", timed[i]);
    put(b, "]");
}
static int numbers(const uint8_t *r) { return g32(r + 0x594) <= 99999999u && g32(r + 0x5D0) <= g32(r + 0x594) && g32(r + 0x5D4) <= 99999999u; }
static int there(const uint8_t *r) { return r[0xDC8] && g32(r + 0x594); }
/* Enemies the turn list has, a bit each: they are in this fight, also while they still come swimming in
 * and the game has not switched them on yet. */
static uint32_t listed(void) {
    uint32_t m = 0;
    for (int i = 0; i < 32; i++) {
        uint32_t who = g8(B(TURN_LIST) + 4 * i);
        if (who == 0xFF) break;
        if (who >= 20 && who < 20 + NENEMY) m |= 1u << (who - 20);
    }
    return m;
}
/* parts the game neither shows nor lets you target have all four flags at 0 */
static int hidden(const uint8_t *r) { return !r[0xDD2] && !r[0xDD6] && !r[0xDD7] && !r[0xDD9]; }

static int foe_there(const uint8_t *r, int in_list) { return there(r) || (in_list && r[0x50] && g32(r + 0x594) && g32(r + 0x5D0)); }

/* 1 sent, 0 not settled yet, -1 could not be read */
static int battle(void) {
    uint32_t pp = g32(B(PARTY_PTR)), ep = g32(B(ENEMY_PTR)), sig[35] = { pp, ep }, p2, e2;
    uint8_t list[TURN_LIST + 128 - BATTLE_MAIN], win[8], target[TARGET_CHR + 2 - BTL_WINDOWS];
    if (!ok(pp) || !ok(ep)) return 0;                      /* just starting */
    if (!rd(pp, fighters, sizeof fighters) || !rd(ep, foes, sizeof foes)) return -1;
    if (!rd(at(BTL_WIN_OPEN), win, 8) || !rd(at(BTL_WINDOWS), target, sizeof target)) return -1;
    /* the same battle after the copy as before it */
    if (!rd(at(BATTLE_MAIN), list, sizeof list) || !rd32(at(PARTY_PTR), &p2) || !rd32(at(ENEMY_PTR), &e2)) return -1;
    if (p2 != pp || e2 != ep || !list[0] || memcmp(list + (TURN_LIST - BATTLE_MAIN), B(TURN_LIST), 128)) return 0;
    for (int i = 0; i < 32; i++) {
        sig[3 + i] = g32(B(TURN_LIST) + 4 * i);
        if ((sig[3 + i] & 0xFF) == 0xFF) break;
    }
    int bad = 0, party_n = 0;
    uint32_t in_list = listed();
    for (int i = 0; i < NPARTY; i++) if (there(fighters + i * REC)) sig[2] |= 1u << i, party_n++, bad |= !numbers(fighters + i * REC);
    for (int i = 0; i < NENEMY; i++) if (foe_there(foes + i * REC, in_list >> i & 1)) sig[2] |= 1u << (20 + i), bad |= !numbers(foes + i * REC);
    if (bad) return -1;
    /* two samples in a row must agree on who is there and whose turn it is */
    int same = !memcmp(sig, battle_sig, sizeof sig);
    memcpy(battle_sig, sig, sizeof sig);
    if (!same || !party_n) return 0;

    Buf b = begin();
    int n = 0, sensor = 0;
    put(&b, "\"active\":true,\"party\":[");
    for (int i = 0; i < NPARTY; i++) {
        const uint8_t *r = fighters + i * REC;
        if (!there(r)) continue;
        sensor |= r[0x6BC] & 1;
        put(&b, "%s{\"slot\":%d", n++ ? "," : "", i);
        name(&b, i);
        put(&b, ",\"hp\":%u,\"maxHp\":%u,\"mp\":%u", g32(r + 0x5D0), g32(r + 0x594), g32(r + 0x5D4));
        statuses(&b, r);
        put(&b, "}");
    }
    put(&b, "],\"enemies\":[");
    n = 0;
    for (int i = 0; i < NENEMY; i++) {
        const uint8_t *r = foes + i * REC;
        int now_on = there(r) && !hidden(r), at_turn = in_list >> i & 1;
        if (!now_on && !(at_turn && foe_there(r, 1))) continue;
        const char *name = words(r + 0x50, 0x20);
        put(&b, "%s{\"slot\":%d", n++ ? "," : "", i);
        if (name[0]) put(&b, ",\"name\":"), put_text(&b, name);
        put(&b, ",\"hp\":%u,\"maxHp\":%u", g32(r + 0x5D0), g32(r + 0x594));
        elements(&b, "absorbs", r[0x5DA]), elements(&b, "immune", r[0x5DB]), elements(&b, "resists", r[0x5DC]), elements(&b, "weak", r[0x5DD]);
        put(&b, ",\"scanned\":%s", r[0x616] & 1 ? "true" : "false");
        statuses(&b, r);
        put(&b, "}");
        /* each enemy once a fight, so one test run shows whether the numbers are right */
        if (!(foes_logged >> i & 1) && foe_lines < 60) {
            plat_log("battle: enemy %d%s \"%s\" %u/%u absorb %x null %x resist %x weak %x head %08x %08x %08x %08x", i, now_on ? "" : " (not switched on yet)", name, g32(r + 0x5D0),
                     g32(r + 0x594), r[0x5DA], r[0x5DB], r[0x5DC], r[0x5DD], g32(r), g32(r + 4), g32(r + 8), g32(r + 12));
            foes_logged |= 1u << i, foe_lines++;
        }
    }
    put(&b, "],\"sensor\":%s,\"preview\":%s,\"turns\":[", sensor ? "true" : "false", *B(TURN_PREVIEW) ? "true" : "false");
    n = 0;
    for (int i = 0; i < 32 && n < 12; i++) {
        uint32_t who = g8(B(TURN_LIST) + 4 * i);
        if (who == 0xFF) break;
        if (who < NPARTY) put(&b, "%s{\"side\":\"party\",\"slot\":%u}", n++ ? "," : "", who);
        else if (who >= 20 && who < 20 + NENEMY) put(&b, "%s{\"side\":\"enemy\",\"slot\":%u}", n++ ? "," : "", who - 20);
    }
    put(&b, "]");
    uint32_t depth = g16(win + 6), who = g16(target + (TARGET_CHR - BTL_WINDOWS));
    uint32_t marked = g32(target + (TARGET_MASK - BTL_WINDOWS)) >> 20 & 0xFF;
    if (g32(win) && depth < 8 && target[depth * 0xF0 + 2] == 1 && who >= 20 && who < 28 && marked >> (who - 20) & 1) put(&b, ",\"aim\":%u", who - 20);
    set(BATTLE, &b);
    return 1;
}

static void no_battle(void) {
    Buf b = begin();
    put(&b, "\"active\":false");
    set(BATTLE, &b);
}
/* One look at a battle. What is shown is never older than BATTLE_OLD_MS: it is confirmed or taken back. */
static void fight_look(void) {
    uint32_t now = plat_ms();
    if (step[FIGHT] == 2 && (int32_t)(now - battle_again) < 0) return;
    int r = battle();
    if (r > 0) { battle_fails = 0, battle_good = now, step_to(FIGHT, 1, NULL); return; }
    if (r < 0) {
        battle_again = now + BATTLE_AGAIN_MS;
        if (++battle_fails >= 3) no_battle(), step_to(FIGHT, 2, "the battle could not be read");
        return;
    }
    battle_fails = 0; /* readable, only not settled */
    if (now - battle_good >= BATTLE_OLD_MS) no_battle();
}
static void fight_over(void) {
    if (step[FIGHT] == 2) step_to(FIGHT, 0, NULL);
    battle_fails = 0, foes_logged = 0;
    memset(battle_sig, 0, sizeof battle_sig);
    no_battle();
}

/* ------------------------------------------------------------------ the area's map */
#define MAX_TRI 8000u
#define MAX_MARK 40
#define MAX_PLACES 32
#define NO_MAP_MS 3000u
#define NO_MAP_NAMELESS_MS 10000u
typedef struct { uint16_t who, model, n, id[4], mask[4]; uint32_t at[4]; } Treasure;
static Treasure treasure[MAX_PLACES];
static int ntreasure;
static uint8_t *ev;                         /* the area's script: a copy */
static uint32_t ev_n, ev_va;
static struct { uint32_t flags; uint16_t who; } marks[MAX_MARK];
static int nmarks;
/* room, event, guide, model, mesh, and what is in the event and the mesh: the next area may load at the same places */
static uint32_t map_id[7], map_seen[7], fog_va;
static int map_state, map_fails;            /* 0 to be read, 1 read, 2 given up here, 3 none so far, 4 the game has no map here */
static uint32_t map_try;

static uint32_t e8(uint32_t o) { return o < ev_n ? ev[o] : 0; }
static uint32_t e16(uint32_t o) { return o < ev_n && ev_n - o >= 2 ? g16(ev + o) : 0; }
static uint32_t e32(uint32_t o) { return o < ev_n && ev_n - o >= 4 ? g32(ev + o) : 0; }

/* the i-th worker of the area's script: five kinds in one block, each of its own size */
static uint32_t worker(uint32_t i, uint32_t *size) {
    uint32_t w = g32(ctrl + 0x1C), n = g16(ctrl + 0x10), c = g16(ctrl + 0x14), b = g16(ctrl + 0x16), d = g16(ctrl + 0x18);
    int a = (int)g16(ctrl + 0x0C) - (int)(b + c + d);
    if (!ok(w) || i >= n || a < 0) return 0;
    if (i < (uint32_t)a) return *size = 0xB58, w + i * 0xB58;
    w += (uint32_t)a * 0xB58, i -= (uint32_t)a;
    if (i < b) return *size = 0x558, w + i * 0x558;
    w += b * 0x558, i -= b;
    if (i < c) return *size = 0x5B8, w + i * 0x5B8;
    w += c * 0x5B8, i -= c;
    if (i < d) return *size = 0x2E8, w + i * 0x2E8;
    return *size = 0x30, w + d * 0x2E8 + (i - d) * 0x30;
}

typedef struct { float x, z, x2, z2, face; uint32_t own; int kind, shown; } Stand;
/* Where a worker stands now. */
static int stand(uint32_t who, Stand *s) {
    uint8_t w[0x594], k;
    uint32_t size = 0, va = worker(who, &size), n = size < sizeof w ? size : sizeof w;
    if (!va || size < 0x2E8 || !rd(va, w, n) || !ok(g32(w)) || !rd(g32(w), &k, 1)) return 0;
    uint32_t p = k == 5 || k == 6 ? 0x284 : 0x558;
    if (p + 0x3C > n) return 0;
    s->kind = k, s->shown = g16(w + 0x36) >> 11 & 1, s->own = g32(w + 0xBC);
    s->x = s->x2 = gf(w + p), s->z = s->z2 = gf(w + p + 8);
    if (k == 2 || k == 5) s->x2 = gf(w + p + 0x30), s->z2 = gf(w + p + 0x38);
    s->face = k == 2 || k == 3 || k == 5 || k == 6 ? 0 : gf(w + p + 0x34);
    return fabsf(s->x) < 1e6f && fabsf(s->z) < 1e6f && fabsf(s->x2) < 1e6f && fabsf(s->z2) < 1e6f;
}

static uint32_t op(uint32_t c, uint32_t *v) { uint32_t o = e8(c); *v = o >= 0x80 ? e16(c + 1) : 0; return o; }
#define LEN(o) ((o) >= 0x80 ? 3u : 1u)

/* whose script the step at a is: the last entry point at or before it */
static int owner(uint32_t n, uint32_t a) {
    uint32_t best = 0;
    int who = -1;
    for (uint32_t i = 0; i < n; i++) {
        uint32_t h = e32(0x38 + 4 * i);
        if (!h) continue;
        uint32_t ne = e16(h + 8), eo = e32(h + 32);
        for (uint32_t k = 0; k < ne && eo; k++) {
            uint32_t e = e32(eo + 4 * k);
            if (e <= a && (who < 0 || e >= best)) best = e, who = (int)i;
        }
    }
    return who;
}

/* Where the script hands out a treasure (call 0x15B) it then sets a bit in the save that says so. */
static void treasures(void) {
    uint32_t size = e32(0), code = e32(0x30), n = e16(0x34), h0 = e32(0x38);
    ntreasure = 0;
    if (!size || !n || n > 256 || !h0) return;
    uint32_t nv = e16(h0 + 2), vo = e32(h0 + 20), o1 = 0, v1 = 0, o, v;
    for (uint32_t a = 0; a < size && ntreasure < MAX_PLACES; a += LEN(o), o1 = o, v1 = v) {
        o = op(code + a, &v);
        if (o != 0xD8 || v != 0x15B || o1 != 0xAE || v1 == 421) continue; /* 421: its bit means something else */
        uint32_t so[48], sv[48], m = 0;
        for (uint32_t b = a + 3; m < 48 && b < size; m++) so[m] = op(code + b, &sv[m]), b += LEN(so[m]);
        for (uint32_t j = 0; j + 3 < m; j++) {
            if (so[j] == 0xD8 && sv[j] == 0x15B) break;
            if ((so[j] != 0xA2 && so[j] != 0x9F) || so[j + 1] != 0xAE || so[j + 2] != 0x03 || (so[j + 3] != 0xA3 && so[j + 3] != 0xA0)
                    || sv[j] != sv[j + 3] || sv[j] >= nv) continue;
            uint32_t var = e32(vo + 8 * sv[j]), k = 0;
            if (so[j] == 0xA2) {
                uint32_t p = j ? j - 1 : 0;
                if (so[p] == 0x2B && p) p--;
                if (!j || so[p] != 0xAE) break;
                k = sv[p];
            }
            uint32_t bit = (var & 0xFFFFFF) + k;
            int who = owner(n, a);
            if (var >> 24 > 1 || bit >= 0x4000 || !sv[j + 1] || sv[j + 1] > 0xFF || who < 0) break;
            Treasure *t = NULL;
            for (int i = 0; i < ntreasure; i++) if (treasure[i].who == who) t = &treasure[i];
            if (!t) t = &treasure[ntreasure++], memset(t, 0, sizeof *t), t->who = (uint16_t)who;
            int known = 0;
            for (int i = 0; i < t->n; i++) known |= t->at[i] == bit && t->mask[i] == sv[j + 1];
            if (!known && t->n < 4) t->id[t->n] = (uint16_t)v1, t->at[t->n] = bit, t->mask[t->n++] = (uint16_t)sv[j + 1];
            break;
        }
    }
    o1 = v1 = 0; /* their models: call 1 with the number before it */
    for (uint32_t a = 0; ntreasure && a < size; a += LEN(o), o1 = o, v1 = v) {
        o = op(code + a, &v);
        if ((o != 0xB5 && o != 0xD8) || v != 1 || o1 != 0xAE) continue;
        int who = owner(n, a);
        for (int i = 0; i < ntreasure; i++) if (treasure[i].who == who && !treasure[i].model) treasure[i].model = (uint16_t)v1;
    }
}

static int script(uint32_t event) {
    uint8_t h[0x3C];
    free(ev), ev = NULL, ev_n = 0;
    if (!rd(event, h, sizeof h)) return 0;
    uint32_t size = g32(h), code = g32(h + 0x30), head = g32(h + 0x2C), n = size + code;
    if (!size || size > 1u << 20 || code > 1u << 20 || head > 1u << 21) return 0;
    if (head && head + 0x200 > n) n = head + 0x200;
    /* whose step is whose (owner()) is in lists behind all that; they end where the number at 0x10 points */
    if (g32(h + 0x10) > n && g32(h + 0x10) < 1u << 21) n = g32(h + 0x10);
    if (!(ev = malloc(n))) return 0;
    /* the last bytes may lie past what the game has mapped */
    if (!rd(event, ev, n) && (n == size + code || (n = size + code, !rd(event, ev, n)))) return 0;
    ev_n = n, ev_va = event;
    return 1;
}

/* The mini-map's own mesh into the map topic. 1 good, 0 not. */
static int mesh(uint32_t model) {
    uint8_t md[0x100], h[0x20], *a = NULL, *c = NULL;
    if (!rd(model, md, sizeof md)) return 0;
    uint32_t m = g32(md + 0x14), nv, vo, n;
    if (!ok(m) || !rd(m, h, sizeof h)) return 0;
    vo = g32(h + 8), nv = g16(h + 0x12);
    int packets = (int16_t)g16(h + 0x10), good = 0;
    if (!nv || packets <= 0 || vo < 0x20 || vo > 0x100000) return 0;
    n = vo + 6 * nv;
    a = malloc(n), c = malloc(n);
    /* two passes that agree: the game may be building it */
    if (!a || !c || !rd(m, a, n) || !rd(m, c, n) || memcmp(a, c, n)) goto done;
    float k[16];
    for (int i = 0; i < 16; i++) k[i] = gf(md + 0xC0 + 4 * i);
    Buf b = begin();
    put(&b, "\"room\":%u,\"ready\":true,\"angle\":", room);
    uint32_t hd = e32(0x2C), ang = hd ? e32(hd + 0x3C) : 0, mp = 0, sc = 0, shown = 0;
    float turn = hd && hd + 0x18 <= ev_n ? gf(ev + hd + 0x14) : 0;
    if (ang && rd32(at(YN_MAP_SYSTEM), &mp) && rd32(mp, &mp) && rd32(mp + 8, &sc) && rd32(sc + 0x18, &shown) && (shown >> 16) < 16) {
        uint8_t f[4];
        if (rd(ev_va + ang + 0x44 + 4 * (shown >> 16), f, 4)) turn = gf(f);
    }
    if (!(fabsf(turn) < 100)) turn = 0;
    put(&b, "%.4f,\"points\":[", turn);
    for (uint32_t i = 0; i < nv; i++) {
        const uint8_t *q = a + vo + 6 * i;
        float x = (int16_t)g16(q), y = (int16_t)g16(q + 2), z = (int16_t)g16(q + 4);
        if (i) put(&b, ",");
        put_num(&b, x * k[0] + y * k[4] + z * k[8] + k[12]), put(&b, ","), put_num(&b, x * k[2] + y * k[6] + z * k[10] + k[14]);
    }
    put(&b, "],\"triangles\":[");
    uint32_t q = 0x20, tris = 0;
    while (packets-- > 0 && q + 0x10 <= n && g16(a + q) != 0xFFFF) {
        int cnt = (int16_t)g16(a + q + 2);
        if (a[q + 1] || cnt < 0) break; /* only plain triangles are known */
        for (int i = 0; i < cnt && tris < MAX_TRI; i++) {
            uint32_t e = q + 0x10 + (uint32_t)i * 0x14 + 0xC;
            if (e + 6 > n) break;
            uint32_t t0 = g16(a + e), t1 = g16(a + e + 2), t2 = g16(a + e + 4);
            if (t0 >= nv || t1 >= nv || t2 >= nv) continue;
            put(&b, "%s%u,%u,%u", tris++ ? "," : "", t0, t1, t2);
        }
        q += 0x10 + (uint32_t)cnt * 0x14;
    }
    put(&b, "]");
    if (fog_va) put(&b, ",\"fog\":["), put_num(&b, gf(md + 0x90) * 10), put(&b, ","), put_num(&b, gf(md + 0xA8) * 10), put(&b, "]");
    good = tris > 0 && b.n < b.cap;
    if (good) set(MAP, &b);
    plat_log("map: room %u \"%s\", %u points, %u triangles, angle %.2f, fog %d", room, area, nv, tris, turn, fog_va != 0);
done:
    free(a), free(c);
    return good;
}

static void no_map(int none) {
    Buf b = begin();
    put(&b, "\"room\":%u,\"ready\":false%s", room, none ? ",\"none\":true" : "");
    set(MAP, &b);
    forget(CHESTS), forget(HERE), forget(SEEN);
}

/* what stands on the map: you, the goal, save spheres, ways out */
static void here(void) {
    static uint32_t faults;
    Buf b = begin();
    int n = 0, you = 0;
    uint32_t leader = ctrl[2] & 0x80 ? g16(ctrl + 0x0A) : 0xFFFF;
    put(&b, "\"room\":%u,\"marks\":[", room);
    for (int i = 0; i < nmarks; i++) {
        Stand s;
        if (!stand(marks[i].who, &s)) { faults++; continue; }
        uint32_t f = s.own & 0x80000000u ? s.own & 0x7FFFFFFFu : marks[i].flags;
        if (marks[i].who == leader) f |= 0x800;
        if (!s.shown || !f || s.kind == 4) continue;
        const char *kind = f & 0x800 ? "you" : f & 0x2000 ? "goal" : f & 0x10000 ? "exit" : (f & 0x100 && (f & 0xF) == 7) ? "save" : "other";
        you |= f & 0x800;
        put(&b, "%s{\"kind\":\"%s\",\"x\":", n++ ? "," : "", kind);
        put_num(&b, (s.x + s.x2) / 2), put(&b, ",\"z\":"), put_num(&b, (s.z + s.z2) / 2);
        if (f & 0x800) put(&b, ",\"face\":%.2f", s.face);
        if (s.x != s.x2 || s.z != s.z2) {
            put(&b, ",\"line\":["), put_num(&b, s.x), put(&b, ","), put_num(&b, s.z), put(&b, ","), put_num(&b, s.x2), put(&b, ",");
            put_num(&b, s.z2), put(&b, "]");
        }
        put(&b, "}");
    }
    put(&b, "]");
    set(HERE, &b);
    static uint32_t logged;
    if (you && logged != room) logged = room, plat_log("map: you are on it, %d marks shown, %u could not be read so far", n, faults);
}
static void chests(void) {
    Buf b = begin();
    int n = 0;
    put(&b, "\"room\":%u,\"list\":[", room);
    for (int i = 0; i < ntreasure; i++) {
        Treasure *t = &treasure[i];
        Stand s;
        if (!t->model || !stand(t->who, &s) || (s.kind >= 2 && s.kind <= 6) || (s.x == 0 && s.z == 0)) continue;
        int chest = t->model >> 12 == 5;
        if (!chest && !s.shown) continue;
        put(&b, "%s{\"kind\":\"%s\",\"x\":", n++ ? "," : "", chest ? "chest" : "person");
        put_num(&b, s.x), put(&b, ",\"z\":"), put_num(&b, s.z), put(&b, ",\"holds\":[");
        for (int k = 0; k < t->n; k++)
            put(&b, "%s{\"id\":%u,\"got\":%s}", k ? "," : "", t->id[k], B(SAVE_DATA)[0x1EC + t->at[k]] & t->mask[k] ? "true" : "false");
        put(&b, "]}");
    }
    put(&b, "]");
    set(CHESTS, &b);
}

static void area_load(uint32_t event, uint32_t model) {
    map_try = plat_ms() + 1000;
    if (script(event)) {
        uint32_t head = e32(0x2C), tab = head ? e32(head + 0x18) : 0, count = 0;
        uint8_t row[8 * MAX_MARK];
        treasures();
        nmarks = 0;
        if (tab && tab < 0x1000000 && rd32(event + tab, &count) && count <= 256) {
            if (count > MAX_MARK) count = MAX_MARK;
            if (count && rd(event + tab + 4, row, 8 * count))
                for (uint32_t i = 0; i < count; i++) marks[nmarks].flags = g32(row + 8 * i), marks[nmarks++].who = (uint16_t)g16(row + 8 * i + 4);
        }
        uint32_t still = 0;
        if (mesh(model) && rd32(at(ATEL_CTRL) + 0x48, &still) && still == event) {
            plat_log("map: %d marks, %d places with treasure", nmarks, ntreasure);
            map_state = 1, map_fails = 0;
            step_to(MESH, 1, NULL);
            return;
        }
    }
    if (++map_fails < 3) return;
    map_state = 2;
    no_map(0);
    step_to(MESH, 2, "the map of this area could not be read");
}

/* A number for the words an area's script and mesh are told apart by; the game does not change them while you are there. */
static uint32_t mark_of(uint32_t va, const uint8_t *at_, int n) {
    uint8_t h[0x38];
    uint32_t sum = 2166136261u;
    if (!ok(va) || !rd(va, h, sizeof h)) return 0;
    for (int i = 0; i < n; i++) sum = (sum ^ g32(h + at_[i])) * 16777619u;
    return sum | 1;
}

static int field(int each_second) {
    static const uint8_t in_event[] = { 0x00, 0x10, 0x2C, 0x30, 0x34 }, in_mesh[] = { 0x08, 0x10, 0x2C };
    uint32_t sys, guide = 0, now[7] = { room }, model = 0;
    uint8_t g[0x74], h[8];
    if (!rd(at(ATEL_CTRL), ctrl, sizeof ctrl) || !rd32(at(YN_MAP_SYSTEM), &sys)) return 0;
    now[1] = ctrl[0] & 1 ? g32(ctrl + 0x48) : 0;
    if (ok(sys) && rd(sys, h, 8) && ok(guide = g32(h + 4)) && rd(guide, g, sizeof g)) {
        model = ok(g32(g)) ? g32(g) : g32(g + 8);
        fog_va = ok(g32(g + 0x70)) ? g32(g + 0x70) : 0;
    }
    now[2] = guide, now[3] = model;
    if (ok(model) && !rd32(model + 0x14, &now[4])) now[4] = 0;
    now[5] = mark_of(now[1], in_event, sizeof in_event), now[6] = mark_of(now[4], in_mesh, sizeof in_mesh);
    if (memcmp(now, map_seen, sizeof now)) { memcpy(map_seen, now, sizeof now); return 1; } /* still changing */
    if (memcmp(now, map_id, sizeof now)) {
        memcpy(map_id, now, sizeof now);
        map_state = 0, map_fails = 0, ntreasure = nmarks = 0, map_try = plat_ms();
        no_map(0);
        if (step[MESH] == 2) step_to(MESH, 0, NULL); /* that was another area */
        if (!ok(now[1]) || !ok(now[4])) map_state = 3;
    }
    if (map_state == 0 && (int32_t)(plat_ms() - map_try) >= 0) area_load(now[1], model), each_second = 1; /* a new map comes with its chests */
    /* an area still loading looks the same as one without a map */
    if (map_state == 3 && plat_ms() - map_try >= (area[0] ? NO_MAP_MS : NO_MAP_NAMELESS_MS)) {
        map_state = 4, no_map(1);
        plat_log("map: the game has none in room %u \"%s\"", room, area);
    }
    if (map_state != 1) return 1;
    here();
    if (each_second) {
        chests();
        uint8_t fog[512];
        if (fog_va && rd(fog_va, fog, sizeof fog)) {
            Buf b = begin();
            put(&b, "\"room\":%u,\"bits\":\"", room);
            for (int i = 0; i < 512; i++) put(&b, "%02x", fog[i]);
            put(&b, "\"");
            set(SEEN, &b);
        }
    }
    return 1;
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

/* how long until the next look */
static uint32_t tick(void) {
    static uint32_t second;
    uint8_t s[MENU_OPEN + 4 - SCENE];
    uint32_t now = plat_ms();
    int each_second = now - second >= 1000;
    if (!rd(at(BLK_LO), blk, BLK_N) || !rd(at(SCENE), s, sizeof s)) {
        if (++fails >= 3 && plat_alive()) step_to(SAVE, 2, "the game's memory could not be read"), stop("the game's memory could not be read");
        return FIELD_MS;
    }
    fails = 0;
    if (each_second) second = now;
    uint32_t was = room;
    room = g16(B(SAVE_DATA));
    int playing = room && g16(B(SAVE_DATA) + 0xBEC) && g32(s) != 0x17;
    if (!playing) {
        for (int i = PARTY; i < NTOPICS; i++) forget(i);
        memset(map_id, 0, sizeof map_id);
        scene("title");
        return 1000;
    }
    if (each_second || room != was) area_name(); /* a new room never goes out with the old one's name */
    if (each_second) party();
    int fight = *B(BATTLE_MAIN) != 0;
    if (fight) {
        fight_look();
    } else {
        fight_over();
        field(each_second);
    }
    scene(fight ? "battle" : s[MENU_OPEN - SCENE] == 1 ? "menu" : "field");
    return fight ? BATTLE_MS : FIELD_MS;
}

/* ------------------------------------------------------------------ finding the game */
static void new_session(void) {
    static int n;
    snprintf(session, sizeof session, "%x-%d", plat_ms(), ++n);
    for (int i = PLACE; i < NTOPICS; i++) if (i != ART) forget(i);
    for (int i = 0; i < NTOPICS; i++) topic[i].dirty = topic[i].body != NULL, topic[i].sent = 0; /* the page starts from nothing */
    memset(step, 0, sizeof step), memset(why_not, 0, sizeof why_not), slow_from_now(), memset(map_id, 0, sizeof map_id), memset(battle_sig, 0, sizeof battle_sig);
    fails = slow = stopped = battle_fails = 0, why_stopped[0] = 0, foes_logged = 0, rate_calls = 0, area[0] = 0, room = 0;
    steps();
}

static int same_build(void) {
    uint8_t d[0x40], h[0x60];
    if (!rd(base, d, sizeof d) || d[0] != 'M' || d[1] != 'Z' || g32(d + 0x3C) > 4096 || !rd(base + g32(d + 0x3C), h, sizeof h)) return -1;
    if (g32(h) != 0x4550) return -1;
    plat_log("game: build stamp %08x, size %08x, loaded at %08x", g32(h + 8), g32(h + 0x50), base);
    return g32(h + 8) == PE_TIMESTAMP && g32(h + 0x50) == PE_IMAGE_SIZE;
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
            uint32_t p = plat_find("FFX.exe");
            if (p != pid) {
                if (pid) new_session();
                pid = p, seen = now, tries = 0;
                if (p) plat_log("game: FFX.exe is running");
            }
            if (!pid) scene(plat_find("FFX-2.exe") ? "x2" : "launcher");
            else if (step[ATTACHED] == 2) scene("stopped");
            else if (step[BUILD] == 2) scene("unsupported");
            else if (now - seen < SETTLE_MS) scene("starting");
            else if (!plat_open(pid, "FFX.exe", &base)) {
                if (++tries >= 3) step_to(ATTACHED, 2, "the game could not be opened for reading");
            } else {
                int same = same_build();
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
        if (live && !strcmp(where, "field")) art_start();
        b = begin(), art_body(&b), set(ART, &b);
        rates();
        flush(link == 2);
        plat_sleep(50);
    }
    plat_close();
}
