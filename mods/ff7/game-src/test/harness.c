// Runs reader.c on made-up memory. Copyright (C) 2026 Simon Holmes. GPL-3.0-or-later.
// stdin:  "poke <hex address> <hex bytes>", "free" (forget everything outside the exe), "checks", "sample <ms>"
// stdout: one line per published message: the topic, then the JSON fields.
#include "../ff7_102_us.h"
#include "../reader.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define HEAP_BASE 0x10000000u // stands for memory the game allocated
#define HEAP_SIZE 0x400000u
static uint8_t *exe, *heap;
static int freed;

static const uint8_t *fixed(uint32_t a) {
    if (a < EXE_BASE || a >= EXE_END) { fprintf(stderr, "read outside the exe: %08x\n", a); exit(3); }
    return exe + (a - EXE_BASE);
}
static int copy(uint32_t a, void *out, size_t n) {
    if (n > 65536) { fprintf(stderr, "too much in one go: %zu\n", n); exit(4); }
    if (freed || a < HEAP_BASE || a - HEAP_BASE + n > HEAP_SIZE) return 0;
    memcpy(out, heap + (a - HEAP_BASE), n);
    return 1;
}
static void publish(int topic, const char *body, size_t n) { printf("%s %.*s\n", TOPIC_NAMES[topic], (int)n, body); }
static void log_line(const char *t) { fprintf(stderr, "%s\n", t); }

int main(void) {
    static char line[8 * 1024 * 1024 + 64];
    exe = calloc(1, EXE_END - EXE_BASE);
    heap = calloc(1, HEAP_SIZE);
    ReaderHost h = {fixed, copy, publish, log_line};
    if (!exe || !heap || !reader_init(&h)) return 2;
    while (fgets(line, sizeof line, stdin)) {
        unsigned a;
        int at;
        if (sscanf(line, "poke %x %n", &a, &at) == 1) {
            uint8_t *to = a >= HEAP_BASE ? heap + (a - HEAP_BASE) : exe + (a - EXE_BASE);
            for (char *p = line + at; p[0] > ' ' && p[1] > ' '; p += 2) {
                char two[3] = {p[0], p[1], 0};
                *to++ = (uint8_t)strtoul(two, NULL, 16);
            }
        } else if (sscanf(line, "sample %u", &a) == 1) {
            reader_sample(a);
            printf("--\n");
        } else if (!strncmp(line, "checks", 6)) {
            printf("checks %d\n", reader_build_checks());
        } else if (!strncmp(line, "free", 4)) {
            freed = 1;
        }
    }
    return 0;
}
