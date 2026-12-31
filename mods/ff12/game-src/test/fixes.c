/* Do the corrections fit together? Jumps, calls and addresses in fixes.h are worked out by hand; this follows them. Run by src/game-side.test.ts. */
#include "../fixes.h"
#include <assert.h>
#include <string.h>
#undef NDEBUG

static uint8_t now[FIX_MAX];
/* where the four bytes at va point to, counted from the end of an instruction that they end */
static uint32_t to(uint32_t va) {
    int32_t d;
    memcpy(&d, now + (va - fixes[0].va), 4);
    return va + 4 + (uint32_t)d;
}

int main(void) {
    for (int i = 0; i < NFIXES; i++) {
        const Fix *f = &fixes[i];
        assert(f->n && f->n <= FIX_MAX && f->puts[0].n);
        for (int k = 0; k < 2; k++) assert(!f->puts[k].n || (f->puts[k].va >= f->va && f->puts[k].va + f->puts[k].n <= f->va + f->n && f->puts[k].n <= 32));
        memset(now, 0xcc, sizeof now);
        uint64_t before = checksum(now, f->n);
        assert(!is_fixed(f, now));
        fix(f, now);
        assert(is_fixed(f, now) && checksum(now, f->n) != before);
        for (uint32_t b = f->n; b < FIX_MAX; b++) assert(now[b] == 0xcc);
    }
    fix(&fixes[0], now);
    uint32_t block = fixes[0].puts[1].va, last = block + 25;
    assert(fixes[0].puts[0].va + 1 + now[fixes[0].puts[0].va - fixes[0].va] == last); /* the jump without Steam ends at the last lea */
    assert(last + 7 == fixes[0].va + fixes[0].n);                                    /* which ends the place */
    assert(to(block + 3) == KEPT_TEXT && to(last + 3) == KEPT_TEXT);                           /* written to and returned: the same text */
    assert(to(block + 8) == 0x1f3a80);                                               /* the call is the one that was there */
    for (int b = 12; b < 25; b++) assert(now[block - fixes[0].va + b] == 0x90);
    return 0;
}
