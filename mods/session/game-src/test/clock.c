/* A clock of its own for the tests, so that slow reading can be tried with real measures: a read takes READ_US (300) and every STRAY-th
 * one 15 ms. Nothing but reads and pauses takes time, so the machine of the test does not matter, and a pause is thirty times
 * shorter than it says. Build with -Dusleep=test_sleep -Dgettimeofday=test_time and run with SLOW_MS=1. */
#include <stdint.h>
#include <stdlib.h>
#include <sys/time.h>
#include <unistd.h>

static uint64_t at = 1800000000000000ull, reads;

int gettimeofday(struct timeval *restrict t, void *restrict zone) {
    (void)zone;
    t->tv_sec = (time_t)(at / 1000000), t->tv_usec = (suseconds_t)(at % 1000000);
    return 0;
}
#undef usleep
int usleep(useconds_t);
int test_sleep(useconds_t us) {
    if (us == 1000) { /* a read */
        const char *each = getenv("READ_US"), *stray = getenv("STRAY");
        at += stray && ++reads % (uint64_t)atoi(stray) == 0 ? 15000u : each ? (uint64_t)atoi(each) : 300u;
        return 0;
    }
    at += us;
    return usleep(us / 30);
}
