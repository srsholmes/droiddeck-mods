#include "helper.h"

#define WAIT_MS (10u * 60 * 1000)  /* for a game that comes late: at least this long ... */
#define ENDED_MS (2u * 60 * 1000)  /* ... and this long after the last program of its launcher is gone */
#define HOUR_MS (60u * 60 * 1000)

/* Whether something has been missing for `ms`. since: 0 while it is there. */
static int gone(uint32_t *since, int there, uint32_t now, uint32_t ms) {
    if (there) *since = 0;
    else if (!*since) *since = now ? now : 1;
    return *since && now - *since >= ms;
}

int stay_look(Stay *s, const Helper *h, uint32_t now, int game, int chain, int first_gone) {
    if (!h->late) return gone(&s->alone, chain, now, h->linger_ms) ? GONE : STAY;
    s->seen |= game;
    if (s->seen) { /* the program we started may hang around; it holds the game open for a while only */
        int left = gone(&s->alone, game, now, h->linger_ms);
        return left && (first_gone || now - s->alone >= 6 * h->linger_ms) ? GONE : STAY;
    }
    int quiet = gone(&s->quiet, chain, now, ENDED_MS);
    return (quiet && now - s->start >= WAIT_MS) || now - s->start >= HOUR_MS ? NEVER_CAME : STAY;
}
