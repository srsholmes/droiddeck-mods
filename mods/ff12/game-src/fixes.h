/* What start.c corrects in the game's memory, and where; addresses as in addr.h. Of the game's own code there is only a checksum here. */
#pragma once
#include "addr.h"
#include <stdint.h>
#include <string.h>

#define FIX_MAX 80
typedef struct { uint32_t va; uint8_t n, is[32]; } Bytes;
typedef struct { const char *what; uint32_t va, n; uint64_t was; Bytes puts[2]; } Fix; /* was: checksum() of the n bytes at va */
#define NFIXES 2
#define KEPT_TEXT 0x2f97800u /* in the last page of the game's data and behind what it uses, so always zero before */
static const Fix fixes[NFIXES] = {
    /* The jump taken without Steam now ends two bytes earlier. Then: lea rcx, [text]; the same call that writes it; nops; lea rax, [text].
     * text: KEPT_TEXT. */
    { "the folder of the saves", 0x1f3f0d, 74, 0x7c17c56e5e5f89b5ull,
      { { 0x1f3f0e, 1, { 0x41 } },
        { 0x1f3f37, 32, { 0x48, 0x8d, 0x0d, 0xc2, 0x38, 0xda, 0x02, 0xe8, 0x3d, 0xfb, 0xff, 0xff, 0x90, 0x90, 0x90, 0x90,
                            0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x48, 0x8d, 0x05, 0xa9, 0x38, 0xda, 0x02 } } } },
    /* the jump over the allocation */
    { "a screen of 1280x720", 0x1dd8f4, 8, 0xdd010887f357435eull, { { 0x1dd8fa, 2, { 0x90, 0x90 } } } },
};

static inline uint64_t checksum(const uint8_t *p, uint32_t n) {
    uint64_t h = 1469598103934665603ull;
    for (uint32_t i = 0; i < n; i++) h = (h ^ p[i]) * 1099511628211ull;
    return h;
}
static inline void fix(const Fix *f, uint8_t *bytes) {
    for (int k = 0; k < 2; k++) memcpy(bytes + (f->puts[k].n ? f->puts[k].va - f->va : 0), f->puts[k].is, f->puts[k].n);
}
/* 1: every correction is in the bytes read from f->va */
static inline int is_fixed(const Fix *f, const uint8_t *now) {
    for (int k = 0; k < 2; k++)
        for (uint32_t i = 0; i < f->puts[k].n; i++)
            if (now[f->puts[k].va - f->va + i] != f->puts[k].is[i]) return 0;
    return 1;
}
