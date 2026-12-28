#include "gta_de.h"
#include <stdarg.h>
#include <stdio.h>
#include <string.h>

void put(Buf *b, const char *fmt, ...) {
    va_list a;
    if (b->n >= b->cap) return;
    va_start(a, fmt);
    int k = vsnprintf(b->p + b->n, b->cap - b->n, fmt, a);
    va_end(a);
    b->n = k < 0 || (size_t)k >= b->cap - b->n ? b->cap : b->n + (size_t)k; /* full: the line is dropped whole */
}
void put_text(Buf *b, const char *s) {
    put(b, "\"");
    for (; *s; s++) {
        if (*s == '"' || *s == '\\') put(b, "\\%c", *s);
        else if ((unsigned char)*s >= 0x20) put(b, "%c", *s);
    }
    put(b, "\"");
}
float gf(const uint8_t *p) { float f; memcpy(&f, p, 4); return f; }
