/* Finds the game's tables by the code that uses them, in the program file on disk; the running game is
 * not touched. Each pattern must be there exactly once, and the address in it must be the one in addr.h. */
#include "core.h"
#include "addr.h"
#include <stdio.h>
#include <string.h>

#define X -1
#define ADDRESS X, X, X, X
static const struct { const char *name; uint32_t want; int at, end; short code[24]; int n; } PATTERN[] = {
    /* at: where the address is; end: where its instruction ends, from which it counts */
    { "units", UNITS, 3, 7, { 0x48, 0x8D, 0x05, ADDRESS, 0x48, 0xC1, 0xE1, 0x09, 0x48, 0x03, 0xC8, 0x74, X, 0xB0, 0x01 }, 18 },
    { "units again", UNITS, 3, 7, { 0x48, 0x8D, 0x15, ADDRESS, 0x41, 0x0F, 0xB6, 0xC1, 0x80, 0xE1, 0x30, 0x48, 0xC1, 0xE0, 0x09 }, 18 },
    { "roster", ROSTER, 3, 7, { 0x4C, 0x8D, 0x1D, ADDRESS, 0x41, 0x83, 0xF8, 0x36, 0x72, X, 0x49, 0x8B, 0xD5, 0xEB, X }, 18 },
    { "roster again", ROSTER, 3, 7, { 0x4C, 0x8D, 0x05, ADDRESS, 0x41, 0x80, 0x78, 0x01, 0xFF, 0x74, X, 0x41, 0x0F, 0xB6, 0x00 }, 18 },
    { "flag", FLAG, 2, 6, { 0x89, 0x35, ADDRESS, 0x48, 0x8D, 0x3D, ADDRESS, 0xBA, 0x76, 0x01, 0x00, 0x00 }, 18 },
    { "phase", PHASE, 2, 7, { 0x83, 0x3D, ADDRESS, 0x0E, 0x0F, 0x84, ADDRESS, 0xE8, ADDRESS }, 18 },
    { "left, set to 0", LEFT, 3, 7, { 0x44, 0x89, 0x2D, ADDRESS, 0xE8, ADDRESS, 0xF3, 0x0F, 0x10, 0x05, ADDRESS, 0xB8, 0x00, 0x10, 0x00 }, 24 },
    { "left, waited for", LEFT, 3, 7, { 0x44, 0x39, 0x2D, ADDRESS, 0xBF, 0x07, 0x00, 0x00, 0x00, 0x41, 0xBF, 0xFF, 0x00, 0x00, 0x00, 0x0F, 0x84 }, 20 },
    /* no address: the turn routine's test for "acts next", which proves the clock's place in a unit */
    { "turn rule", 0, 0, 0, { 0x41, 0xF7, 0x83, 0xB7, 0x01, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x41, 0x8B, 0xFA, 0x41, 0x0F, 0xB6, 0x03 }, 18 },
};

static uint32_t u32(const uint8_t *p) { return p[0] | (uint32_t)p[1] << 8 | (uint32_t)p[2] << 16 | (uint32_t)p[3] << 24; }

int find_check(const uint8_t *exe, size_t n) {
    int bad = 0;
    const int all = (int)(sizeof PATTERN / sizeof *PATTERN);
    uint32_t pe, text = 0, from = 0, size = 0;
    if (n < 0x400 || exe[0] != 'M' || exe[1] != 'Z' || (pe = u32(exe + 0x3C)) > n - 0x200 || u32(exe + pe) != 0x4550) return all;
    uint32_t sections = exe[pe + 6] | (uint32_t)exe[pe + 7] << 8, table = pe + 24 + (exe[pe + 20] | (uint32_t)exe[pe + 21] << 8);
    for (uint32_t i = 0; i < sections && i < 32 && (uint64_t)table + 40 * (i + 1) <= n; i++) {
        const uint8_t *s = exe + table + 40 * i;
        if (!memcmp(s, ".text\0\0", 8)) text = u32(s + 12), size = u32(s + 16), from = u32(s + 20);
    }
    if (!size || (uint64_t)from + size > n) return all;
    const uint8_t *code = exe + from;
    for (int i = 0; i < all; i++) {
        int hits = 0;
        uint32_t found = 0;
        for (const uint8_t *p = code, *last = code + size - PATTERN[i].n; p <= last && (p = memchr(p, PATTERN[i].code[0], (size_t)(last - p) + 1)); p++) {
            int k = 1;
            while (k < PATTERN[i].n && (PATTERN[i].code[k] == X || p[k] == PATTERN[i].code[k])) k++;
            if (k < PATTERN[i].n) continue;
            hits++;
            if (PATTERN[i].want) found = text + (uint32_t)(p - code) + (uint32_t)PATTERN[i].end + u32(p + PATTERN[i].at);
        }
        int good = hits == 1 && found == PATTERN[i].want;
        if (!good) bad++;
        plat_log("find: %s, %d time%s, +0x%X%s", PATTERN[i].name, hits, hits == 1 ? "" : "s", found, good ? "" : ", NOT as expected");
    }
    return bad;
}
