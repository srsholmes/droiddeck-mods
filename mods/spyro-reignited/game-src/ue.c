#include "ue.h"
#include "fields.h"
#include <stdlib.h>
#include <string.h>

int is_pointer(uint64_t p) { return p >= 0x10000 && p < TOP_64 && !(p & 7); }
int read_ptr(uint64_t va, uint64_t *p) {
    uint8_t b[8];
    if (!mem_read(va, b, 8)) return 0;
    *p = g64(b);
    return is_pointer(*p);
}
int list_at(const uint8_t *head, uint64_t *data, uint32_t *n, uint32_t most) {
    *data = g64(head), *n = g32(head + 8);
    uint32_t room = g32(head + 12);
    if (*n > most || *n > room || room > 1u << 24) return 0;
    return !*n || is_pointer(*data);
}
int text_at(const uint8_t *head, char *out, uint32_t n) {
    uint64_t p;
    uint32_t k;
    uint8_t w[256];
    out[0] = 0;
    if (!list_at(head, &p, &k, 4096)) return 0;
    if (k > n) k = n;
    if (k > sizeof w / 2) k = sizeof w / 2;
    if (!k) return 1;
    if (!mem_read(p, w, k * 2)) return 0;
    uint32_t i = 0;
    for (; i + 1 < k; i++) {
        uint32_t c = g16(w + 2 * i);
        if (!c) break;
        out[i] = c >= 32 && c < 127 ? (char)c : '?';
    }
    out[i] = 0;
    return 1;
}

/* ------------------------------------------------------------------ names */
static uint64_t table, piece[NAME_PIECES];

void names_forget(void) { table = 0, memset(piece, 0, sizeof piece); }
static int entry_text(uint64_t entry, char out[NAME_N]) {
    uint8_t e[NAME_TEXT + NAME_N];
    uint32_t got = sizeof e;
    /* a name near the end of its page may have nothing readable behind it */
    while (!mem_read(entry, e, got)) if ((got -= 16) <= NAME_TEXT) return 0;
    if (g32(e) & 1) return 0; /* none of ours has letters of two bytes */
    uint32_t n = got - NAME_TEXT;
    memcpy(out, e + NAME_TEXT, n);
    out[n < NAME_N ? n : NAME_N - 1] = 0;
    return 1;
}
int name_of(uint32_t index, char out[NAME_N]) {
    uint32_t p = index / NAMES_PER_PIECE;
    uint64_t entry;
    out[0] = 0;
    if (!table || p >= NAME_PIECES) return 0;
    if (!piece[p] && !read_ptr(table + 8 * p, &piece[p])) return piece[p] = 0;
    return read_ptr(piece[p] + 8ull * (index % NAMES_PER_PIECE), &entry) && entry_text(entry, out);
}
static int is_table(uint64_t p) {
    uint8_t tail[8];
    uint64_t first, entry;
    char name[NAME_N];
    if (!mem_read(p + NAMES_TAIL, tail, 8)) return 0;
    uint32_t n = g32(tail), pieces = g32(tail + 4);
    if (n < 10000 || n > NAME_PIECES * NAMES_PER_PIECE || pieces != (n + NAMES_PER_PIECE - 1) / NAMES_PER_PIECE) return 0;
    return read_ptr(p, &first) && read_ptr(first, &entry) && entry_text(entry, name) && !strcmp(name, "None") &&
           read_ptr(first + 8, &entry) && entry_text(entry, name) && !strcmp(name, "ByteProperty");
}

#define SEEN (1u << 17)
static uint32_t tried;
static int scan(uint64_t from, uint64_t to, uint64_t base, uint32_t size, uint64_t *seen, int (*breathe)(void)) {
    static uint8_t b[1 << 15];
    for (uint64_t at = from; at < to; at += sizeof b) {
        uint32_t n = to - at < sizeof b ? (uint32_t)(to - at) : sizeof b;
        if (!breathe()) return 0;
        if (!mem_read(at, b, n)) continue; /* a page that is not there */
        for (uint32_t i = 0; i + 8 <= n; i += 8) {
            uint64_t v = g64(b + i);
            if (!is_pointer(v) || (v >= base && v < base + size)) continue;
            uint32_t h = (uint32_t)((v >> 3) * 0x9E3779B97F4A7C15ull >> 47);
            uint32_t steps = 0;
            while (seen[h] && seen[h] != v && steps++ < 64) h = (h + 1) & (SEEN - 1);
            if (seen[h] == v) continue;
            seen[h] = v;
            if (!(++tried & 63) && !breathe()) return 0;
            if (is_table(v)) {
                table = v;
                plat_log("names: the table is at exe+%llx, after %u tries", (unsigned long long)(at + i - base), tried);
                return 1;
            }
        }
    }
    return 0;
}
int names_find(uint64_t base, uint32_t near_to, int (*breathe)(void)) {
    uint8_t h[0x1000];
    names_forget();
    if (!mem_read(base, h, sizeof h)) return 0;
    uint32_t pe = g32(h + 0x3C);
    if (pe > sizeof h - 0x200) return 0;
    uint32_t n = g16(h + pe + 6), first = pe + 24 + g16(h + pe + 20), size = g32(h + pe + 0x50);
    uint64_t *seen = calloc(SEEN, sizeof *seen);
    int found = 0;
    tried = 0;
    /* the engine keeps its own pointers together: around the world first, then everywhere */
    for (int all = 0; seen && all < 2 && !found && breathe(); all++)
        for (uint32_t i = 0; i < n && first + 40 * (i + 1) <= sizeof h && !found && breathe(); i++) {
            const uint8_t *s = h + first + 40 * i;
            uint32_t from = g32(s + 12), to = from + g32(s + 8);
            if (!(g32(s + 36) & 0x80000000u) || to < from || to > size) continue;
            if (!all) {
                if (near_to < from || near_to >= to) continue;
                uint32_t a = near_to & ~7u, room = 0x40000;
                if (a - from > room) from = a - room;
                if (to - a > room) to = a + room;
            }
            found = scan(base + from, base + to, base, size, seen, breathe);
        }
    free(seen);
    if (!found) plat_log("names: no table among %u pointers in %u sections", tried, n);
    return found;
}

/* ------------------------------------------------------------------ objects */
int class_of(uint64_t object, uint64_t *cls, char name[NAME_N]) {
    uint8_t o[O_N];
    if (!is_pointer(object) || !mem_read(object, o, sizeof o)) return 0;
    *cls = g64(o + O_CLASS);
    return is_pointer(*cls) && mem_read(*cls, o, sizeof o) && name_of(g32(o + O_NAME), name);
}
int fields_find(uint64_t cls, Field *f, int n, int (*breathe)(void)) {
    int missing = n;
    for (int i = 0; i < n; i++) f[i].at = -1;
    for (int up = 0; cls && up < 24 && missing; up++) {
        uint8_t s[F_N], e[F_N];
        if (!mem_read(cls, s, sizeof s)) return -1;
        uint64_t at = g64(s + S_CHILDREN);
        for (int k = 0; at && k < 4000 && missing; k++) {
            char name[NAME_N];
            if (!(k & 31)) breathe();
            if (!is_pointer(at) || !mem_read(at, e, sizeof e)) return -1;
            if (name_of(g32(e + O_NAME), name))
                for (int i = 0; i < n; i++)
                    if (f[i].at < 0 && !strcmp(name, f[i].name)) {
                        uint32_t place = g32(e + P_OFFSET);
                        if (place < 0x10000) f[i].at = (int32_t)place, missing--;
                    }
            at = g64(e + F_NEXT);
        }
        cls = g64(s + S_SUPER);
    }
    return missing;
}

uint8_t *map_read(const uint8_t *head, uint32_t size, uint32_t most, uint32_t *n) {
    uint64_t data;
    uint32_t all, used = 0;
    const uint8_t *bits = head + MAP_BITS;
    uint8_t *more = NULL, *out = NULL;
    *n = 1;
    if (!list_at(head, &data, &all, most)) return NULL;
    if (!all) { *n = 0; return NULL; }
    uint64_t away = g64(head + MAP_MORE);
    if (away) {
        uint32_t k = (all + 31) / 32 * 4;
        if (!is_pointer(away) || !(more = malloc(k)) || !mem_read(away, more, k)) { free(more); return NULL; }
        bits = more;
    } else if (all > 128) return NULL;
    if ((out = malloc((size_t)all * size)) && mem_read(data, out, all * size)) {
        for (uint32_t i = 0; i < all; i++)
            if (bits[i / 8] >> (i % 8) & 1) memmove(out + (size_t)used++ * size, out + (size_t)i * size, size);
        *n = used;
    } else free(out), out = NULL;
    free(more);
    if (out && !used) free(out), out = NULL, *n = 0;
    return out;
}
