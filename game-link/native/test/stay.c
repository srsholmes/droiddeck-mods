/* Prints when the starter leaves. stay <late> <first gone at> <game from> <game to> <chain from> <chain to>, in seconds; looks every 2. */
#include "../helper.h"
#include <stdio.h>
#include <stdlib.h>

int main(int n, char **a) {
    uint32_t v[7] = { 0 };
    for (int i = 1; i < n && i < 7; i++) v[i] = (uint32_t)atoi(a[i]);
    Helper h = { .late = (int)v[1], .linger_ms = 15000 };
    uint32_t start = 0xFFFFFFF0u; /* the clock starts over during the game */
    Stay s = { .start = start };
    for (uint32_t t = 2; t < 20000; t += 2) {
        int verdict = stay_look(&s, &h, start + t * 1000, t >= v[3] && t < v[4], t >= v[5] && t < v[6], t >= v[2]);
        if (verdict != STAY) return printf("%u %s", t, verdict == GONE ? "gone" : "never came"), 0;
    }
    return printf("stays"), 0;
}
