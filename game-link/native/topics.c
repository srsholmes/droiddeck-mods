#include "helper.h"
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SEND_MS 500u /* a topic goes out at most twice a second */
#define BEAT_MS 2000u
#define HEAD 200     /* room for what comes before the body */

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

Topic topic[MAX_TOPICS];
static char session[24];
static uint32_t seq, last_line;

Buf begin(void) {
    static char *scratch;
    if (!scratch) scratch = malloc(MAX_LINE);
    return (Buf){ scratch, 0, scratch ? MAX_LINE - HEAD : 0 }; /* no memory: everything is too long */
}
void set(int t, const Buf *b) {
    if (b->n >= b->cap) { plat_log("%s: too long, not sent", helper()->topics[t]); return; }
    if (topic[t].body && topic[t].n == b->n && !memcmp(topic[t].body, b->p, b->n)) return;
    if (topic[t].cap < b->n + 1) {
        char *p = realloc(topic[t].body, b->n + 1); /* never of 0 bytes: an empty body is a line too */
        if (!p) return;
        topic[t].body = p, topic[t].cap = b->n + 1;
    }
    memcpy(topic[t].body, b->p, b->n);
    topic[t].n = b->n, topic[t].dirty = 1;
}
void forget(int t) {
    free(topic[t].body);
    topic[t].body = NULL, topic[t].n = topic[t].cap = 0, topic[t].dirty = 0;
}

static int line(const char *t, const char *body, size_t n) {
    static char *out;
    if (!out && !(out = malloc(MAX_LINE))) return 0;
    int k = snprintf(out, HEAD, "{\"t\":\"%s\",\"v\":1,\"session\":\"%s\",\"seq\":%u", t, session, ++seq);
    if (n) out[k++] = ',', memcpy(out + k, body, n), k += (int)n;
    out[k++] = '}';
    last_line = plat_ms();
    return link_line(out, (size_t)k);
}
void flush(int fresh) {
    uint32_t now = plat_ms();
    for (int t = 0; helper()->topics[t]; t++) {
        if (!topic[t].body || (!fresh && (!topic[t].dirty || (topic[t].sent && now - topic[t].sent_at < SEND_MS)))) continue;
        if (!line(helper()->topics[t], topic[t].body, topic[t].n)) return;
        topic[t].dirty = 0, topic[t].sent = 1, topic[t].sent_at = now;
    }
    if (plat_ms() - last_line >= BEAT_MS) line("beat", NULL, 0); /* asks again: the lines above took time */
}
void session_new(void) {
    static int n;
    snprintf(session, sizeof session, "%x-%d", plat_ms(), ++n);
    for (int t = 0; t < MAX_TOPICS; t++) topic[t].dirty = topic[t].body != NULL, topic[t].sent = 0;
    rate = (Rate){ 0 };
    slow_from_now();
}
