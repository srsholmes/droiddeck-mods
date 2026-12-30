// Runs boosters.c on a made-up driver, or on a real AF3DN.P. Copyright (C) 2026 Simon Holmes. GPL-3.0-or-later.
// boosters made-up | moved | twice | <path of AF3DN.P>
// stdin: "start" (FFNx reads its settings), "state <keys 0 or 1>", "do <line of the page>", "raw" (the object's bytes), "break"
#include "../boosters.h"
#include "ffnx.h"
#include <stdio.h>

static uint8_t *load(const char *path, uint32_t *base) {
    FILE *f = fopen(path, "rb");
    if (!f) exit(2);
    fseek(f, 0, SEEK_END);
    long n = ftell(f);
    rewind(f);
    uint8_t *file = malloc((size_t)n);
    if (fread(file, 1, (size_t)n, f) != (size_t)n) exit(2);
    uint32_t pe, size;
    memcpy(&pe, file + 0x3c, 4), memcpy(base, file + pe + 52, 4), memcpy(&size, file + pe + 80, 4);
    uint8_t *m = calloc(1, size);
    memcpy(m, file, 0x1000);
    for (int i = 0; i < file[pe + 6]; i++) {
        uint32_t head[4]; // size in memory, place in memory, size in the file, place in the file
        memcpy(head, file + pe + 24 + (file[pe + 20] | file[pe + 21] << 8) + 40 * i + 8, 16);
        memcpy(m + head[1], file + head[3], head[2] < head[0] ? head[2] : head[0]);
    }
    free(file), fclose(f);
    return m;
}

int main(int argc, char **argv) {
    static char line[1024], out[256];
    if (argc != 2) return 2;
    uint32_t base = 0x10000000;
    int made_up = !strcmp(argv[1], "made-up") || !strcmp(argv[1], "moved") || !strcmp(argv[1], "twice");
    uint8_t *image = made_up ? malloc(FFNX_SIZE) : load(argv[1], &base);
    if (made_up) make_ffnx(image, base, strcmp(argv[1], "moved") ? 17 : 18);
    if (!strcmp(argv[1], "twice")) for (uint32_t i = 0; i < 3; i++) { // a second object used the same way
        uint32_t from = 0x1100 + 16 * i, at = from + 0x40, call;
        memcpy(image + at, image + from, 10);
        put32(image + at + 1, base + FFNX_OBJECT + 0x40);
        memcpy(&call, image + from + 6, 4);
        put32(image + at + 6, call - 0x40);
    }
    Boosters b;
    const char *why;
    int found = boosters_find(image, base, &b, &why);
    printf("%s %x %x\n", found ? "found" : why, b.hacks ? (unsigned)(b.hacks - image) + base : 0, b.voice ? (unsigned)(b.voice - image) + base : 0);
    while (fgets(line, sizeof line, stdin)) {
        line[strcspn(line, "\n")] = 0;
        if (!strcmp(line, "start")) { double one = 1; memcpy(b.hacks + 8, &one, 8); *b.voice = 1; }
        else if (!strcmp(line, "break")) b.hacks[17] = 7;
        else if (!strncmp(line, "state ", 6)) { boosters_state(&b, line[6] == '1', out, sizeof out); puts(out); }
        else if (!strncmp(line, "do ", 3)) printf("%d\n", boosters_do(&b, line + 3));
        else if (!strcmp(line, "raw")) { for (int i = 0; i < 20; i++) printf("%02x", b.hacks[i]); puts(""); }
    }
    free(image);
    return 0;
}
