#include "way.h"
#include <math.h>
#include <string.h>

#define STEP_CM 50.0f      /* so far apart are two points */
#define WORLD_CM 2200000.0f /* the engine has nothing beyond this */
#define GOING_CM 60.0f     /* a second: slower than this has no direction */

Step way[WAY_MOST];
int nway, way_dir = -1;
uint32_t way_n;
int32_t way_at[3];

static int seen, waits;    /* waits: the last place is not among the points yet */
static uint32_t last_ms;
static float last[3], from[3]; /* at the last look, and at the last point */
static uint8_t from_how;

void way_cut(void) { seen = 0; }
void way_clear(void) { nway = seen = 0, way_dir = -1; }

static void add(const float at[3], int how, int cut) {
    if (nway == WAY_MOST) memmove(way, way + 1, sizeof *way * (WAY_MOST - 1)), nway--;
    for (int i = 0; i < 3; i++) way[nway].at[i] = (int32_t)lroundf(at[i] / 10);
    way[nway].how = (uint8_t)how, way[nway++].cut = (uint8_t)cut, way_n++;
}
static float apart(const float a[3], const float b[3]) {
    return sqrtf((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) + (a[2] - b[2]) * (a[2] - b[2]));
}
int way_look(const Look *l, const float v[3]) {
    int good = l->doing != REPLAY;
    for (int i = 0; i < 3; i++) good &= fabsf(l->at[i]) < WORLD_CM;
    if (!good) return seen = 0;
    if (!seen || !(apart(last, l->at) <= JUMP_CM + l->speed * 2 * (float)(l->ms - last_ms) / 1000)) {
        memcpy(from, l->at, sizeof from), from_how = (uint8_t)l->doing, seen = waits = 1, way_dir = -1;
    } else if (apart(from, l->at) >= STEP_CM) {
        if (waits) add(from, from_how, 1), waits = 0;
        add(l->at, l->doing, 0);
        memcpy(from, l->at, sizeof from);
    }
    memcpy(last, l->at, sizeof last), last_ms = l->ms;
    if (v[0] * v[0] + v[1] * v[1] > GOING_CM * GOING_CM) way_dir = ((int)lroundf(atan2f(v[1], v[0]) * 57.29578f / 5) * 5 + 360) % 360;
    int32_t at[3];
    int far = 0;
    for (int i = 0; i < 3; i++) at[i] = (int32_t)lroundf(l->at[i] / 10), far |= at[i] - way_at[i] > 1 || way_at[i] - at[i] > 1;
    if (far) memcpy(way_at, at, sizeof at); /* he sways a little when he stands: that is no news */
    return 1;
}
