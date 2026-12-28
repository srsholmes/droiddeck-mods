#include "helper.h"
#include <stdlib.h>
#include <string.h>

#define WIN_MS 500u
#define CHUNK 65536u
#ifndef SLOW_WINDOW_MS
#define SLOW_WINDOW_MS 5000u
#endif
#define SLOW_PERCENT 10u
#define FROZEN_PERCENT 50u

static uint32_t win_at, win_calls, win_bytes;             /* this half second */
static uint32_t sum_calls, sum_bytes, sum_ms, worst, sum_at; /* since rate_look() last had news */
static uint32_t slow_at, slow_ms;                         /* the window the reads are timed in */
static int slow;
Rate rate;

int mem_read(uint64_t va, void *out, uint32_t n) {
    const Helper *h = helper();
    uint8_t *o = out;
    uint32_t most = h->bytes < CHUNK ? h->bytes : CHUNK;
    if (va < 0x10000 || va > h->top || n > h->top - va) return 0;
    while (n) {
        uint32_t k = n < most ? n : most, now = plat_ms();
        if (now - win_at >= WIN_MS) win_at = now, win_calls = win_bytes = 0;
        if (win_calls >= h->calls || win_bytes + k > h->bytes) {
            plat_sleep(WIN_MS - (now - win_at));
            continue;
        }
        win_calls++, win_bytes += k, sum_calls++, sum_bytes += k;
        int good = plat_read(va, o, k);
        uint32_t took = plat_ms() - now;
        sum_ms += took, slow_ms += took;
        if (took > worst) worst = took;
        if (!good) return 0;
        va += k, o += k, n -= k;
    }
    return 1;
}
int mem_u32(uint64_t va, uint32_t *v) {
    uint8_t b[4];
    if (!mem_read(va, b, 4)) return 0;
    *v = g32(b);
    return 1;
}
int mem_program(uint64_t base, uint32_t *stamp, uint32_t *size) {
    uint8_t d[0x40], h[0x60];
    if (!mem_read(base, d, sizeof d) || d[0] != 'M' || d[1] != 'Z' || g32(d + 0x3C) > 4096) return 0;
    if (!mem_read(base + g32(d + 0x3C), h, sizeof h) || g32(h) != 0x4550) return 0;
    *stamp = g32(h + 8), *size = g32(h + 0x50);
    plat_log("game: loaded at %llx, stamp %08x, size %08x", (unsigned long long)base, *stamp, *size);
    return 1;
}
uint8_t *file_whole(const char *path, size_t max, size_t *n) {
    void *f = plat_file(path);
    if (!f) return NULL;
    int64_t size = plat_file_size(f);
    uint8_t *b = size > 0 && (uint64_t)size <= max && size <= 0x7FFFFFFF ? malloc((size_t)size) : NULL;
    if (b && !plat_file_read(f, 0, b, (uint32_t)size)) free(b), b = NULL;
    plat_file_close(f);
    *n = b ? (size_t)size : 0;
    return b;
}

int rate_look(uint32_t every_ms) {
    static int lines;
    uint32_t now = plat_ms(), span = now - sum_at;
    if (!sum_at) { sum_at = now | 1; return 0; }
    if (span < every_ms) return 0;
    int news = sum_calls != 0;
    if (news) {
        rate = (Rate){ (uint32_t)(sum_calls * 1000ull / span), (uint32_t)(sum_bytes * 1000ull / 1024 / span), worst };
        if (lines++ < 60) plat_log("reads: %u calls and %u KB a second, slowest %u ms, %u.%u%% of the time", rate.calls, rate.kb, worst, sum_ms * 100 / span, sum_ms * 1000 / span % 10);
    }
    sum_calls = sum_bytes = sum_ms = worst = 0, sum_at = now | 1;
    return news;
}

void slow_from_now(void) { slow_at = plat_ms(), slow_ms = 0, slow = 0; }
const char *too_slow_look(void) {
    uint32_t span = plat_ms() - slow_at;
    if (span < SLOW_WINDOW_MS) return NULL;
    uint32_t share = slow_ms * 100 / span;
    slow = share >= SLOW_PERCENT ? slow + 1 : 0;
    if (slow) plat_log("reads: %u%% of the last %u ms went into reading", share, span);
    slow_at = plat_ms(), slow_ms = 0;
    if (slow < 2 && share < FROZEN_PERCENT) return NULL;
    slow = 0;
    return "reading the game is too slow on this setup";
}
