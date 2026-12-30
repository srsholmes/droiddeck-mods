// A made-up driver with the few pieces of FFNx that boosters.c looks for. Copyright (C) 2026 Simon Holmes. GPL-3.0-or-later.
#pragma once
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

enum { FFNX_SIZE = 0x5000, FFNX_OBJECT = 0x4010, FFNX_VOICE = 0x4100 };

static void put32(uint8_t *at, uint32_t v) { memcpy(at, &v, 4); }

/// `base`: the address the code thinks it is at. `getter`: where the function for the field "attack by itself" looks, 17 in FFNx.
static void make_ffnx(uint8_t *m, uint32_t base, int getter) {
    static const uint32_t parts[3][3] = {{0x1000, 0x1000, 0x60000020}, {0x2000, 0x1000, 0x40000040}, {0x4000, 0x1000, 0xc0000040}};
    static const uint8_t speed[] = {0x55, 0x8b, 0xec, 0x83, 0xec, 0x08, 0x80, 0x79, 3, 0, 0x74, 0x11, 0xf2, 0x0f, 0x10, 0x41, 8};
    const uint32_t functions[] = {0x1800, 0x1840, 0x1880};
    memset(m, 0, FFNX_SIZE);
    m[0] = 'M', m[1] = 'Z', m[0x3c] = 0x80;
    memcpy(m + 0x80, "PE\0", 4);
    m[0x86] = 3, m[0x94] = 0xe0;
    put32(m + 0x80 + 24 + 56, FFNX_SIZE);
    for (int i = 0; i < 3; i++) {
        uint8_t *head = m + 0x80 + 24 + 0xe0 + 40 * i;
        put32(head + 8, parts[i][1]), put32(head + 12, parts[i][0]), put32(head + 36, parts[i][2]);
    }
    memcpy(m + functions[0], speed, sizeof speed);
    memcpy(m + functions[1], (uint8_t[]){0x8a, 0x41, 16, 0xc3}, 4);
    memcpy(m + functions[2], (uint8_t[]){0x8a, 0x41, (uint8_t)getter, 0xc3}, 4);
    for (uint32_t i = 0; i < 3; i++) { // mov ecx, object; call function
        uint32_t at = 0x1100 + 16 * i;
        m[at] = 0xb9, put32(m + at + 1, base + FFNX_OBJECT), m[at + 5] = 0xe8, put32(m + at + 6, functions[i] - at - 10);
    }
    strcpy((char *)m + 0x2100, "Voice auto text mode: %s");
    m[0x1200] = 0x80, m[0x1201] = 0x3d, put32(m + 0x1202, base + FFNX_VOICE); // cmp byte [switch], 0
    m[0x1210] = 0x68, put32(m + 0x1211, base + 0x2100);                     // push the text
    m[FFNX_OBJECT + 2] = 1, m[FFNX_OBJECT + 16] = 1, m[FFNX_VOICE] = 1;
}
static inline void start_ffnx(uint8_t *m) { double one = 1; memcpy(m + FFNX_OBJECT + 8, &one, 8); }
