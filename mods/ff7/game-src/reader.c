// Copyright (C) 2026 Simon Holmes. GPL-3.0-or-later. See reader.h.
// Structure offsets and the shown-HP rule come from FFNx and ff7-recomp-android (GPL-3.0); see NOTICES.md.
#include "reader.h"
#include "ff7_102_us.h"
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

const char *const TOPIC_NAMES[T_COUNT] = {"hello", "mode", "kernel", "party", "vars", "field", "battle", "sceneA", "sceneB", "boosters", "names"};

#define BODY_MAX (1024 * 1024 - 512) // DroidDeck drops lines over 1 MiB
#define FILE_MAX (4u * 1024 * 1024)
#define PIECE 65536u                 // most to copy from the game in one go
#define PART_RAW 780000u             // per scene message; multiple of 3, so base64 pieces join up

static ReaderHost H;
static char *body;
static size_t used;
static uint8_t *file_buf;

static uint16_t u16(const uint8_t *p) { return (uint16_t)(p[0] | p[1] << 8); }
static uint32_t u32(const uint8_t *p) { return p[0] | p[1] << 8 | p[2] << 16 | (uint32_t)p[3] << 24; }
static uint16_t fixed16(uint32_t a) { return u16(H.fixed(a)); }

// ---- writing ----
static void put(const char *fmt, ...) {
    va_list ap;
    if (used >= BODY_MAX) return;
    va_start(ap, fmt);
    int n = vsnprintf(body + used, BODY_MAX - used, fmt, ap);
    va_end(ap);
    if (n > 0) used += (size_t)n;
}
static void begin(void) { used = 0; body[0] = 0; }
static void send(int topic) {
    if (used < BODY_MAX) H.publish(topic, body, used); // an overlong message is dropped, not cut
}
static void put_base64(const uint8_t *p, size_t n) {
    static const char d[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    if (used + (n + 2) / 3 * 4 >= BODY_MAX) { used = BODY_MAX; return; }
    char *o = body + used;
    for (size_t i = 0; i < n; i += 3) {
        uint32_t v = (uint32_t)p[i] << 16 | (i + 1 < n ? p[i + 1] << 8 : 0) | (i + 2 < n ? p[i + 2] : 0);
        *o++ = d[v >> 18]; *o++ = d[v >> 12 & 63];
        *o++ = i + 1 < n ? d[v >> 6 & 63] : '=';
        *o++ = i + 2 < n ? d[v & 63] : '=';
    }
    *o = 0;
    used = (size_t)(o - body);
}

// The font's codes 0x60 to 0xBF as Unicode; 0 where it has no letter.
static const uint16_t HIGH[0x60] = {
    0xC4, 0xC1, 0xC7, 0xC9, 0xD1, 0xD6, 0xDC, 0xE1, 0xE0, 0xE2, 0xE4, 0xE3, 0xE5, 0xE7, 0xE9, 0xE8,
    0xEA, 0xEB, 0xED, 0xEC, 0xEE, 0xEF, 0xF1, 0xF3, 0xF2, 0xF4, 0xF6, 0xF5, 0xFA, 0xF9, 0xFB, 0xFC,
    0, 0xB0, 0xA2, 0xA3, 0xD9, 0xDB, 0xB6, 0xDF, 0xAE, 0xA9, 0x2122, 0xB4, 0xA8, 0x2260, 0xC6, 0xD8,
    0x221E, 0xB1, 0x2264, 0x2265, 0xA5, 0xB5, 0x2202, 0x3A3, 0x3A0, 0x3C0, 0, 0xAA, 0xBA, 0x3A9, 0xE6, 0xF8,
    0xBF, 0xA1, 0xAC, 0x221A, 0x192, 0x2248, 0x2206, 0xAB, 0xBB, 0x2026, 0, 0xC0, 0xC3, 0xD5, 0x152, 0x153,
    0x2013, 0x2014, 0x201C, 0x201D, 0x2018, 0x2019, 0xF7, 0x25CA, 0xFF, 0x178, 0, 0, 0x2039, 0x203A, 0, 0,
};
// ,"key":"text" from FF7 text; nothing when it is empty.
static void put_text(const char *key, const uint8_t *s, size_t n) {
    char out[200];
    size_t o = 0;
    for (size_t i = 0; i < n && s[i] != 0xFF && o < sizeof out - 8; i++) {
        uint8_t c = s[i];
        // some menu mods put an icon glyph before a name
        if (!i && c >= 0x60 && c < 0xC0 && n > 1 && s[1] >= 0x10 && s[1] <= 0x3A) continue;
        if (c <= 0x5E) {
            char a = (char)(c + 0x20);
            if (a == '"' || a == '\\') out[o++] = '\\';
            out[o++] = a;
        } else if (c >= 0x60 && c < 0xC0 && HIGH[c - 0x60]) {
            o += (size_t)snprintf(out + o, sizeof out - o, "\\u%04x", HIGH[c - 0x60]);
        }
    }
    while (o && out[o - 1] == ' ') o--;
    out[o] = 0;
    if (o) put(",\"%s\":\"%s\"", key, out);
}

// ---- reading ----
// The game runs on while we copy: take a block twice and keep it only when both are the same.
static int steady(uint32_t address, uint8_t *out, uint8_t *again, size_t n) {
    for (int i = 0; i < 3; i++) {
        memcpy(out, H.fixed(address), n);
        memcpy(again, H.fixed(address), n);
        if (!memcmp(out, again, n)) return 1;
    }
    return 0;
}

int reader_build_checks(void) {
    int ok = 0;
    for (int i = 0; i < BUILD_CHECK_COUNT; i++) ok += u32(H.fixed(BUILD_CHECKS[i].at)) == BUILD_CHECKS[i].value;
    return ok;
}

int reader_init(const ReaderHost *host) {
    H = *host;
    body = malloc(BODY_MAX + 8);
    file_buf = malloc(FILE_MAX);
    return body && file_buf;
}

static uint8_t save[SAVEMAP_SIZE], twin[SAVEMAP_SIZE];
static uint8_t bat[BATTLE_SIZE], shown[SHOWN_SIZE], types[3 * ENEMY_SIZE];
static int in_game, on_world, mode_now = -1;
static uint32_t mode_since;

static const char *mode_name(int m) {
    switch (m) {
    case MODE_FIELD: return "field";
    case MODE_BATTLE: case MODE_SWIRL: return "battle";
    case MODE_WORLD: return "world";
    case MODE_MENU: case MODE_BATTLE_MENU: return "menu";
    case MODE_MAIN_MENU: case MODE_INTRO: case MODE_CREDITS: case MODE_GAMEOVER: case MODE_ENDING: return "title";
    default: return "other"; // minigames and short changes of scene
    }
}

static void sample_kernel(void) {
    // magic and attacks, weapons, armour, materia
    static const struct { int section; const char *key; uint32_t n; } S[] = {{1, "attacks", 128 * 28}, {5, "weapons", 128 * 44}, {6, "armour", 32 * 36}, {8, "materia", 96 * 20}};
    begin();
    for (int i = 0; i < 4; i++) {
        uint32_t at = u32(H.fixed(A_KERNEL_TABLE + 4u * (uint32_t)S[i].section));
        if (at < EXE_BASE || at + S[i].n > EXE_END) continue;
        put(",\"%s\":\"", S[i].key);
        put_base64(H.fixed(at), S[i].n);
        put("\"");
    }
    send(T_KERNEL);
}

// ---- names ----
// Mods bring their own kernel2.bin, and 7th Heaven slips it in while the game loads: the file in the folder is then not
// what the menus show. So the names come from memory.
static int get(uint32_t address, void *out, size_t n) {
    if (address >= EXE_BASE && address < EXE_END && n <= EXE_END - address) { memcpy(out, H.fixed(address), n); return 1; }
    return H.copy(address, out, n);
}

/// Where the sections of kernel2.bin are. FFNx jumps from the game's function to one of its own, which ends with
/// mov [number * 4 + array], esi. Returns 0 when it looks different.
static int text_sections(uint32_t at[TEXT_SECTIONS]) {
    uint8_t head[5], code[160], list[4 * TEXT_SECTIONS];
    if (!get(A_TEXT_ADD, head, sizeof head)) return 0;
    if (head[0] != 0xE9) {
        if (u32(H.fixed(A_TEXT_COUNT)) != TEXT_SECTIONS) return 0;
        for (uint32_t i = 0; i < TEXT_SECTIONS; i++) at[i] = A_TEXT + fixed16(A_TEXT_OFFSETS + 2 * i);
        return 1;
    }
    if (!get(A_TEXT_ADD + 5 + u32(head + 1), code, sizeof code)) return 0;
    for (size_t i = 0; i + 7 <= sizeof code; i++) {
        if (code[i] != 0x89 || code[i + 1] != 0x34 || code[i + 2] != 0x85) continue;
        if (!get(u32(code + i + 3), list, sizeof list)) return 0;
        for (uint32_t k = 0; k < TEXT_SECTIONS; k++) at[k] = u32(list + 4 * k);
        return 1;
    }
    return 0;
}

/// One section: an offset for each text, then the texts. Its length is not kept anywhere, so it ends with its last text.
static size_t text_section(uint32_t at, unsigned count, uint8_t *out, size_t cap) {
    size_t n = 2 * count, last = 0;
    if (!at || !get(at, out, n)) return 0;
    for (unsigned i = 0; i < count; i++) {
        size_t o = u16(out + 2 * i);
        if (o < n || o >= cap) return 0;
        if (o > last) last = o;
    }
    if (!get(at + (uint32_t)n, out + n, last - n)) return 0;
    for (size_t i = last; i < cap && i < last + 100; i++) {
        if (!get(at + (uint32_t)i, out + i, 1)) return 0;
        if (out[i] == 0xFF) return i + 1;
        if (out[i] == 0xF9) { // copy from earlier text: the next byte says from where, and may be 0xFF
            if (++i >= cap || !get(at + (uint32_t)i, out + i, 1)) return 0;
        }
    }
    return 0;
}

static void sample_names(void) {
    static const struct { int section; const char *key; unsigned count; } S[] = {
        {9, "attacks", 256}, {10, "items", 128}, {11, "weapons", 128}, {12, "armour", 32}, {13, "accessories", 32}, {14, "materia", 96}};
    static uint8_t text[16384];
    uint32_t at[TEXT_SECTIONS];
    if (!text_sections(at)) return;
    begin();
    for (int i = 0; i < 6; i++) {
        size_t n = text_section(at[S[i].section], S[i].count, text, sizeof text);
        if (!n) return; // all or none: the page has the file to go by
        put(",\"%s\":\"", S[i].key);
        put_base64(text, n);
        put("\"");
    }
    send(T_NAMES);
}

// A member's record, found by its first byte as the game does (0x4316CA). In the flashback young Cloud (9) and
// Sephiroth (10) sit in the records of Cait Sith and Vincent. An empty place in the party is 0xFF.
#define YOUNG_CLOUD 9
static const uint8_t *record_of(unsigned id) {
    for (int i = 0; id <= 10 && i < 9; i++) if (save[0x54 + 0x84 * i] == id) return save + 0x54 + 0x84 * i;
    return NULL;
}

static void sample_party(void) {
    begin();
    put(",\"moment\":%u,\"gil\":%u", u16(save + VARS_AT), u32(save + 0xB7C));
    put_text("place", save + 0xF0C, 24);
    static const int CORNERS[4] = {0, 2, 1, 3}; // the game goes down the left side first, the message goes across
    uint8_t w[16], any = 0;
    memcpy(w, H.fixed(A_WINDOW_COLOURS), sizeof w);
    for (int c = 0; c < 4; c++) any |= w[4 * c] | w[4 * c + 1] | w[4 * c + 2];
    if (any) { // all black: the game has not set them yet
        put(",\"window\":[");
        for (int c = 0; c < 4; c++) {
            const uint8_t *bgr = w + 4 * CORNERS[c];
            put("%s[%u,%u,%u]", c ? "," : "", bgr[2], bgr[1], bgr[0]);
        }
        put("]");
    }
    put(",\"members\":[");
    int first = 1;
    for (int slot = 0; slot < 3; slot++) {
        unsigned id = save[0x4F8 + slot];
        const uint8_t *c = record_of(id);
        if (!c) continue;
        unsigned hp = u16(c + 0x2C), max = u16(c + 0x38), mp = u16(c + 0x30), maxmp = u16(c + 0x3A);
        if (hp > max) max = u16(c + 0x2E); // someone who just joined still has old totals
        if (mp > maxmp) maxmp = u16(c + 0x32);
        if (c[1] < 1 || c[1] > 99 || hp > 9999 || !max || max > 9999) continue;
        put("%s{\"slot\":%d,\"id\":%u,\"level\":%u,\"hp\":%u,\"maxHp\":%u,\"mp\":%u,\"maxMp\":%u", first ? "" : ",", slot, id, c[1], hp, max, mp, maxmp);
        // young Cloud's own record starts without a name
        put_text("name", id == YOUNG_CLOUD && c[0x10] == 0xFF ? save + 0x54 + 0x10 : c + 0x10, 12);
        put(",\"weapon\":%u,\"armour\":%u,\"materia\":[", c[0x1C], c[0x1D]);
        int f = 1;
        for (int s = 0; s < 16; s++) {
            uint32_t m = u32(c + 0x40 + 4 * s);
            if ((m & 0xFF) == 0xFF) continue;
            put("%s[%d,%u,%u]", f ? "" : ",", s, m & 0xFF, m >> 8);
            f = 0;
        }
        put("]}");
        first = 0;
    }
    put("]");
    send(T_PARTY);
}

static void sample_vars(void) {
    begin();
    put(",\"bits\":\"");
    put_base64(save + VARS_AT, VARS_SIZE);
    put("\"");
    send(T_VARS);
}

// The HP the game shows drops when the number appears; the real one drops seconds earlier and would spoil the hit.
// The shown one keeps 16 bits, so for bigger enemies take the value with those bits nearest the real one.
static int shown_hp(int actor, int hp, int max, uint32_t now) {
    if (now - mode_since < 1500) return hp; // the records are still being set up
    int low = u16(shown + 0x44 * actor + 0x38), v = low;
    if (max > 0xFFFF) {
        v = hp + ((low - hp) & 0xFFFF);
        if (v - hp > 0xD000) v -= 0x10000;
    }
    return v < 0 || v > max ? hp : v;
}

static void sample_battle(uint32_t now) {
    uint8_t again[BATTLE_SIZE];
    if (!steady(A_BATTLE, bat, again, BATTLE_SIZE) || !steady(A_BATTLE_SHOWN, shown, again, SHOWN_SIZE) || !steady(A_ENEMY_TYPES, types, again, sizeof types)) return;
    unsigned enemies = u16(bat + 0x1A);
    // the gauge in the save (+0x0F) is only written when the fight is over (0x5C6CAD), and a mod keeps a picture's letter there
    unsigned limit = u16(H.fixed(A_LIMIT_READY));
    begin();
    put(",\"party\":[");
    int first = 1;
    for (int i = 0; i < 3; i++) {
        const uint8_t *a = bat + 0x3C + 0x68 * i;
        int hp = (int)u32(a + 0x2C), max = (int)u32(a + 0x30);
        if (max <= 0 || max > 9999 || hp < 0 || hp > max) continue;
        put("%s{\"slot\":%d,\"hp\":%d,\"maxHp\":%d,\"mp\":%u,\"atb\":%u,\"limit\":%s}", first ? "" : ",", i, shown_hp(i, hp, max, now), max, u16(a + 0x28), u16(shown + 0x44 * i) >> 8, limit >> i & 1 ? "true" : "false");
        first = 0;
    }
    put("],\"enemies\":[");
    first = 1;
    unsigned used_types = 0;
    for (int i = 4; i < 10; i++) {
        const uint8_t *a = bat + 0x3C + 0x68 * i;
        int hp = (int)u32(a + 0x2C), max = (int)u32(a + 0x30);
        if (!(enemies >> i & 1) || max <= 0 || max > 9999999 || hp < 0 || hp > max || a[8] > 2) continue;
        put("%s{\"slot\":%d,\"type\":%u,\"hp\":%d,\"maxHp\":%d}", first ? "" : ",", i, a[8], shown_hp(i, hp, max, now), max);
        used_types |= 1u << a[8];
        first = 0;
    }
    put("],\"types\":[");
    first = 1;
    for (int t = 0; t < 3; t++) {
        const uint8_t *r = types + ENEMY_SIZE * t;
        if (!(used_types >> t & 1)) continue;
        put("%s{\"type\":%d,\"level\":%u", first ? "" : ",", t, r[0x20]);
        put_text("name", r, 32);
        put(",\"elements\":[");
        for (int k = 0, f = 1; k < 8; k++) {
            if (r[0x28 + k] == 0xFF || r[0x30 + k] == 0xFF) continue;
            put("%s[%u,%u]", f ? "" : ",", r[0x28 + k], r[0x30 + k]);
            f = 0;
        }
        put("],\"loot\":[");
        for (int k = 0, f = 1; k < 4; k++) {
            if (u16(r + 0x8C + 2 * k) == 0xFFFF) continue;
            put("%s[%u,%u]", f ? "" : ",", r[0x88 + k], u16(r + 0x8C + 2 * k));
            f = 0;
        }
        put("]");
        if (u16(r + 0xA0) != 0xFFFF) put(",\"morph\":%u", u16(r + 0xA0));
        if (r[0xA2]) put(",\"back\":%u", r[0xA2]);
        put("}");
        first = 0;
    }
    put("]");
    send(T_BATTLE);
}

// ---- the painted scene: the field file the game has just unpacked ----
static const int WANTED[] = {0, 1, 3, 4, 7, 8}; // scripts, camera, palette, floor, exits, painting
#define WANTED_COUNT 6
typedef struct { uint16_t id; uint32_t at, off[9], end, sum; } SceneKey;
static SceneKey last_key, sent_key;
static unsigned rev;
static int have_scene, tries;

static uint32_t mix(uint32_t h, const uint8_t *p, size_t n) {
    for (size_t i = 0; i < n; i++) h = (h ^ p[i]) * 16777619u;
    return h;
}

// The same scene, wherever in memory it is: the game loads it again after every fight.
static int same_scene(const SceneKey *a, const SceneKey *b) {
    return a->id == b->id && a->end == b->end && a->sum == b->sum && !memcmp(a->off, b->off, sizeof a->off);
}

// Which scene is loaded, or 0 while there is none to trust.
static int scene_key(SceneKey *k) {
    uint8_t head[42], probe[256];
    memset(k, 0, sizeof *k);
    k->id = fixed16(A_FIELD_ID);
    k->at = u32(H.fixed(A_FIELD_FILE));
    if (k->at < 0x10000 || !H.copy(k->at, head, sizeof head) || u16(head) || u32(head + 2) != 9) return 0;
    for (int i = 0; i < 9; i++) {
        k->off[i] = u32(head + 6 + 4 * i);
        if (k->off[i] < sizeof head || k->off[i] > FILE_MAX - 8 || (i && k->off[i] <= k->off[i - 1])) return 0;
    }
    uint8_t len[4];
    if (!H.copy(k->at + k->off[8], len, 4)) return 0;
    k->end = k->off[8] + 4 + u32(len);
    if (k->end < k->off[8] || k->end > FILE_MAX) return 0;
    // Only bytes the game never writes to: the floor, the camera and the end of the painting. Never past the end of
    // a section: a small floor is soon followed by the doors, where FFNx keeps the walking direction.
    k->sum = 2166136261u;
    uint32_t n = k->off[5] - k->off[4];
    if (n > sizeof probe) n = sizeof probe;
    if (!H.copy(k->at + k->off[4], probe, n)) return 0;
    k->sum = mix(k->sum, probe, n);
    n = k->off[2] - k->off[1];
    if (n > 40) n = 40;
    if (!H.copy(k->at + k->off[1], probe, n)) return 0;
    k->sum = mix(k->sum, probe, n);
    if (k->end < 64 || !H.copy(k->at + k->end - 64, probe, 64)) return 0;
    k->sum = mix(k->sum, probe, 64);
    return 1;
}

static void send_scene(const SceneKey *k) {
    // In small pieces: under Wine one large read could hold up the game's own calls to wineserver.
    for (uint32_t at = 0; at < k->end; at += PIECE) {
        uint32_t n = k->end - at < PIECE ? k->end - at : PIECE;
        if (!H.copy(k->at + at, file_buf + at, n)) { tries++; return; }
    }
    SceneKey after;
    if (!scene_key(&after) || memcmp(&after, k, sizeof after)) return; // it changed under us
    uint32_t len[WANTED_COUNT], total = 0;
    for (int i = 0; i < WANTED_COUNT; i++) {
        uint32_t o = k->off[WANTED[i]], limit = WANTED[i] == 8 ? k->end : k->off[WANTED[i] + 1];
        len[i] = u32(file_buf + o);
        if (o + 4 > limit || len[i] > limit - o - 4) { tries++; return; }
        memmove(file_buf + total, file_buf + o + 4, len[i]); // always moves down
        total += len[i];
    }
    rev++;
    sent_key = *k;
    have_scene = 1;
    for (int part = 0; part < 2; part++) {
        uint32_t from = part * PART_RAW, n = total > from ? total - from : 0;
        if (n > PART_RAW) n = PART_RAW;
        begin();
        put(",\"rev\":%u,\"id\":%u,\"total\":%u,\"sections\":[", rev, k->id, total);
        for (int i = 0; i < WANTED_COUNT; i++) put("%s[%d,%u]", i ? "," : "", WANTED[i], len[i]);
        put("],\"data\":\"");
        put_base64(file_buf + from, n);
        put("\"");
        send(T_SCENE_A + part);
    }
    char line[96];
    snprintf(line, sizeof line, "scene %u sent, %u bytes", k->id, total);
    H.log(line);
}

static void sample_field(void) {
    SceneKey k;
    int loaded = scene_key(&k);
    if (loaded && !memcmp(&k, &last_key, sizeof k)) {
        // the same twice in a row, so it is not half loaded
        if (!(have_scene && same_scene(&k, &sent_key)) && tries < 3) send_scene(&k);
    } else {
        tries = 0;
    }
    last_key = k;

    unsigned id = fixed16(A_FIELD_ID);
    begin();
    put(",\"id\":%u", id);
    if (loaded && have_scene && same_scene(&k, &sent_key)) put(",\"rev\":%u", rev);
    if (*H.fixed(A_CONTROL_TAKEN)) put(",\"busy\":true");

    static uint8_t models[64 * MODEL_SIZE];
    unsigned n = fixed16(A_MODEL_COUNT) & 0xFF, me = fixed16(A_PLAYER_MODEL);
    uint32_t at = u32(H.fixed(A_MODELS));
    if (n && n <= 64 && at >= 0x10000 && H.copy(at, models, n * MODEL_SIZE)) {
        if (me < n) {
            const uint8_t *m = models + MODEL_SIZE * me;
            int x = (int32_t)u32(m + 0x0C) / 4096, y = (int32_t)u32(m + 0x10) / 4096, z = (int32_t)u32(m + 0x14) / 4096;
            if (abs(x) < 32768 && abs(y) < 32768 && abs(z) < 32768) put(",\"you\":[%d,%d,%d]", x, y, z);
        }
        put(",\"shown\":[");
        for (unsigned i = 0, f = 1; i < n; i++) if (models[MODEL_SIZE * i + 0x62]) { put("%s%u", f ? "" : ",", i); f = 0; }
        put("]");
    }
    int lines = fixed16(A_LINE_COUNT);
    if (lines <= 32) {
        put(",\"linesOff\":[");
        for (int e = 0, f = 1; e < 64; e++) {
            int l = *H.fixed(A_ENTITY_LINE + (uint32_t)e);
            if (l < lines && !*H.fixed(A_LINES + 0x18u * (uint32_t)l + 0x0C)) { put("%s%d", f ? "" : ",", e); f = 0; }
        }
        put("]");
    }
    send(T_FIELD);
}

void reader_sample(uint32_t now) {
    static int kernel_wait;
    int m = fixed16(A_MODE);
    if (m != mode_now) { mode_now = m; mode_since = now; }
    if (m == MODE_FIELD || m == MODE_BATTLE || m == MODE_WORLD) in_game = 1;
    else if (m == MODE_MAIN_MENU || m == MODE_CREDITS || m == MODE_GAMEOVER || m == MODE_INTRO) in_game = 0;
    // A menu or a fight does not say where you are, so keep it.
    if (m == MODE_WORLD) on_world = 1;
    else if (m == MODE_FIELD || !in_game) on_world = 0;
    // The raw number is not in the message: it would only be noise on the page. The log gets each one once.
    static uint32_t logged;
    if (m < 32 && !(logged >> m & 1)) {
        char line[64];
        logged |= 1u << m;
        snprintf(line, sizeof line, "first time in mode %d (%s)", m, mode_name(m));
        H.log(line);
    }
    begin();
    put(",\"mode\":\"%s\",\"inGame\":%s", mode_name(m), in_game ? "true" : "false");
    if (on_world) put(",\"world\":true");
    send(T_MODE);
    if (!in_game) return;
    if (kernel_wait-- <= 0) { sample_kernel(); sample_names(); kernel_wait = 10; }
    if (steady(A_SAVEMAP, save, twin, SAVEMAP_SIZE)) { sample_party(); sample_vars(); }
    if (m == MODE_BATTLE) {
        sample_battle(now);
    } else {
        begin();
        put(",\"party\":[],\"enemies\":[],\"types\":[]"); // no old fight when the next one starts
        send(T_BATTLE);
    }
    if (m == MODE_FIELD) sample_field();
}
