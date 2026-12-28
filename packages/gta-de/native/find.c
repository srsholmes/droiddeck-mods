/* Finds the game's globals by the code that uses them, in the program file on disk; the running game is not
 * touched. The file goes by in pieces, so 90 MB of it never sit in memory. Each piece of code must be there
 * exactly once: another count means another build, and that field is left out. */
#include "gta_de.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

const char *const FIELD_NAME[F_COUNT] = { "players", "focus", "radar", "script", "on-mission", "pickups", "tags", "tag-count",
                                          "hour", "minute", "day", "people", "vehicles", "objects",
                                          "rampage-model", "jumps", "jumps-total", "rampages", "rampages-total", "area" };
#define PIECE (1u << 20)
#define LONGEST 48

typedef struct { short c[LONGEST]; int n, hits; uint32_t found; } Code;

static int parse(const char *s, Code *k) {
    k->n = k->hits = 0;
    for (; *s; s += s[2] ? 3 : 2) {
        unsigned v;
        if (k->n == LONGEST) return 0;
        if (s[0] == '?') k->c[k->n++] = -1;
        else if (sscanf(s, "%2x", &v) == 1) k->c[k->n++] = (short)v;
        else return 0;
    }
    return k->n > 4 && k->c[0] >= 0 && k->c[1] >= 0;
}

static void scan(void *f, uint32_t from, uint32_t size, uint32_t rva, Code *code, uint8_t *buf) {
    static uint8_t first[256], second[256];
    memset(first, 0, 256), memset(second, 0, 256);
    for (int i = 0; i < F_COUNT; i++) if (code[i].n) first[code[i].c[0]] = 1, second[code[i].c[1]] = 1;
    uint32_t keep = 0;
    for (uint32_t at = 0; at < size;) { /* buf holds the last bytes of the piece before, then this piece */
        uint32_t k = size - at < PIECE ? size - at : PIECE;
        if (!plat_file_read(f, (uint64_t)from + at, buf + keep, k)) { plat_log("find: the program file stops at %u", from + at); return; }
        uint32_t have = keep + k, base = rva + at - keep, stop = at + k == size ? have : have - LONGEST;
        for (uint32_t p = 0; p < stop; p++) {
            if (!first[buf[p]] || p + 1 >= have || !second[buf[p + 1]]) continue;
            for (int i = 0; i < F_COUNT; i++) {
                const Code *c = &code[i];
                if (!c->n || c->c[0] != buf[p] || p + (uint32_t)c->n > have) continue;
                int j = 1;
                while (j < c->n && (c->c[j] < 0 || c->c[j] == buf[p + j])) j++;
                if (j < c->n) continue;
                code[i].hits++;
                code[i].found = base + p + (uint32_t)GAME.place[i].end + g32(buf + p + GAME.place[i].disp);
            }
        }
        reader_busy();
        keep = have - stop;
        memmove(buf, buf + stop, keep);
        at += k;
    }
}

int find_all(Found *out) {
    memset(out, 0, sizeof *out);
    void *f = plat_file(GAME.exe_path);
    if (!f) { plat_log("find: %s is not there", GAME.exe_path); return 0; }
    static Code code[F_COUNT];
    uint8_t *buf = malloc(PIECE + LONGEST), head[0x1000];
    uint32_t t = plat_ms(), pe = 0;
    if (!buf || !plat_file_read(f, 0, head, sizeof head) || head[0] != 'M' || head[1] != 'Z' || (pe = g32(head + 0x3C)) > 0x800 || g32(head + pe) != 0x4550) {
        plat_log("find: the program file could not be read");
        free(buf), plat_file_close(f);
        return 0;
    }
    out->ok = 1, out->stamp = g32(head + pe + 8), out->image = g32(head + pe + 0x50);
    for (int i = 0; i < F_COUNT; i++) if (!GAME.place[i].code || !parse(GAME.place[i].code, &code[i])) code[i].n = code[i].hits = 0;
    uint32_t sections = g16(head + pe + 6), table = pe + 24 + g16(head + pe + 20);
    for (uint32_t i = 0; i < sections && table + 40 * (i + 1) <= sizeof head; i++) {
        const uint8_t *s = head + table + 40 * i;
        uint32_t rva = g32(s + 12), size = g32(s + 16), from = g32(s + 20);
        if (g32(s + 36) & 0x20000000u) scan(f, from, size, rva, code, buf);
        else if (!memcmp(s, ".rsrc\0\0", 8)) /* the version, in front of its fixed part */
            for (uint32_t at = 0; at < size && at < (4u << 20) && !out->version[0]; at += PIECE) {
                uint32_t k = size - at < PIECE ? size - at : PIECE;
                if (!plat_file_read(f, (uint64_t)from + at, buf, k)) break;
                for (uint32_t p = 0; p + 16 <= k; p += 4)
                    if (g32(buf + p) == 0xFEEF04BDu) { out->version[0] = (int)g16(buf + p + 10), out->version[1] = (int)g16(buf + p + 8), out->version[2] = (int)g16(buf + p + 14), out->version[3] = (int)g16(buf + p + 12); break; }
            }
    }
    free(buf), plat_file_close(f);
    plat_log("find: %s %d.%d.%d.%d, stamp %08x, looked through in %u ms", GAME.exe, out->version[0], out->version[1], out->version[2], out->version[3], out->stamp, plat_ms() - t);
    for (int i = 0; i < F_COUNT; i++) {
        if (!code[i].n) continue;
        int good = code[i].hits == 1 && code[i].found < out->image && code[i].found < GAME.max_image;
        if (good) out->at[i] = code[i].found;
        const char *moved = good && GAME.place[i].seen_at && GAME.place[i].seen_at != code[i].found ? " (moved)" : "";
        plat_log("find: %s, %d time%s, +0x%X%s", FIELD_NAME[i], code[i].hits, code[i].hits == 1 ? "" : "s", code[i].found, good ? moved : ", NOT used");
    }
    return 1;
}
