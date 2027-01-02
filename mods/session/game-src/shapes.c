#include "shapes.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define LARGE 2000.0f      /* decimetres from the middle: more than that is the sky, or the plain around the level */
#define SMALL 2.5f         /* less is litter */
#define TREE_CM 60.0f      /* half as high as the lowest tree */

typedef struct { float x, y, a, b, cos, sin, low, high; uint64_t part; uint8_t kind, what; } Box; /* decimetres; a, b: half sizes, a along (cos, sin) */
static Box *box;
int nboxes, boxes_full, boxes_cut;

/* ------------------------------------------------------------------ where something is */
int place_from(const uint8_t *b, Place *p) {
    float q = 0;
    for (int i = 0; i < 4; i++) p->q[i] = ue_float(b + 4 * i), q += p->q[i] * p->q[i];
    if (!(q > 0.9f && q < 1.1f)) return 0;
    for (int i = 0; i < 3; i++) {
        p->at[i] = ue_float(b + 0x10 + 4 * i), p->size[i] = ue_float(b + 0x20 + 4 * i);
        if (!(fabsf(p->at[i]) < WORLD_CM) || !(fabsf(p->size[i]) < 1000)) return 0;
    }
    return 1;
}
void place_turn(const Place *p, const float in[3], float out[3]) { /* large, turned, moved */
    float v[3], t[3];
    const float *q = p->q;
    for (int i = 0; i < 3; i++) v[i] = in[i] * p->size[i];
    for (int i = 0; i < 3; i++) t[i] = 2 * (q[(i + 1) % 3] * v[(i + 2) % 3] - q[(i + 2) % 3] * v[(i + 1) % 3]);
    for (int i = 0; i < 3; i++) out[i] = p->at[i] + v[i] + q[3] * t[i] + q[(i + 1) % 3] * t[(i + 2) % 3] - q[(i + 2) % 3] * t[(i + 1) % 3];
}

/* ------------------------------------------------------------------ what something is */
static const struct { const char *word; uint8_t what; } words[] = {
    { "stair", STAIRS }, { "stairs", STAIRS }, { "stairset", STAIRS }, { "staircase", STAIRS }, { "step", STAIRS }, { "steps", STAIRS }, { "doubleset", STAIRS },
    { "rail", RAILING }, { "rails", RAILING }, { "railing", RAILING }, { "railings", RAILING }, { "flatbar", RAILING }, { "hadrail", RAILING }, { "handrails", RAILING },
    { "ledge", EDGE }, { "ledges", EDGE }, { "hubba", EDGE }, { "hubbas", EDGE }, { "wedge", EDGE }, { "pad", EDGE }, { "coping", EDGE },
    { "bench", BENCH }, { "benches", BENCH }, { "table", BENCH }, { "picnic", BENCH }, { "seat", BENCH },
    { "planter", PLANTER }, { "planters", PLANTER }, { "flowerpot", PLANTER },
    { "barrier", BARRIER }, { "barriers", BARRIER }, { "jersey", BARRIER }, { "fence", BARRIER }, { "bollard", BARRIER }, { "rack", BARRIER }, { "bikerack", BARRIER }, { "blockade", BARRIER },
    { "water", WATER }, { "pool", WATER }, { "pond", WATER }, { "river", WATER }, { "fountain", WATER }, { "waterfall", WATER },
    { "statue", STATUE }, { "sculpture", STATUE }, { "monument", STATUE }, { "memorial", STATUE }, { "obelisk", STATUE },
    { "grass", LAWN }, { "lawn", LAWN }, { "soil", LAWN }, { "dirt", LAWN }, { "ivy", LAWN },
    { "street", STREET }, { "streets", STREET }, { "road", STREET }, { "roads", STREET }, { "asphalt", STREET }, { "crosswalk", STREET }, { "parking", STREET },
    { "sidewalk", PAVED }, { "ground", PAVED }, { "floor", PAVED }, { "plaza", PAVED }, { "pavement", PAVED }, { "square", PAVED }, { "tiles", PAVED }, { "flat", PAVED }, { "path", PAVED },
    { "building", HOUSE }, { "buildingbase", HOUSE }, { "wall", HOUSE }, { "walls", HOUSE }, { "roof", HOUSE }, { "window", HOUSE }, { "windows", HOUSE }, { "door", HOUSE }, { "facade", HOUSE }, { "fasade", HOUSE }, { "glass", HOUSE },
    { "balcony", HOUSE }, { "tower", HOUSE }, { "church", HOUSE }, { "house", HOUSE }, { "ceiling", HOUSE }, { "scaffolding", HOUSE }, { "garage", HOUSE }, { "arch", HOUSE }, { "pillar", HOUSE }, { "pillars", HOUSE },
    { "pole", POLE }, { "lightpole", POLE }, { "flagpole", POLE }, { "lamp", POLE }, { "light", POLE }, { "lights", POLE }, { "post", POLE }, { "sign", POLE }, { "signs", POLE }, { "hydrant", POLE }, { "cone", POLE }, { "antenna", POLE },
    { "car", CAR }, { "cars", CAR }, { "truck", CAR }, { "van", CAR }, { "bus", CAR }, { "taxi", CAR }, { "trailer", CAR },
    { "curb", KERB }, { "curbs", KERB }, { "kerb", KERB },
    { "ramp", RAMP }, { "bank", RAMP }, { "quarter", RAMP }, { "kicker", RAMP }, { "bowl", RAMP },
};
static int ends_in(const char *s, size_t n, const char *word) { /* "handrail": for the short ones only as a whole, or "car" were in "scar" */
    size_t k = strlen(word);
    return n == k ? !memcmp(s, word, k) : n > k && k >= 4 && !memcmp(s + n - k, word, k) && !(n == k + 1 && !memcmp(word, "rail", 4)); /* no trail */
}
/* The last word that says something wins: "Stair_Handrail_Wall", "PlanterSoil", "GrassCurb" */
int what_is(const char *name) {
    int what = PLAIN;
    for (const char *p = name; *p;) {
        char low[64];
        size_t n = 0;
        if (!((*p >= 'a' && *p <= 'z') || (*p >= 'A' && *p <= 'Z'))) { p++; continue; }
        do { /* to the next capital after a small letter, number or line */
            low[n++] = *p >= 'A' && *p <= 'Z' ? (char)(*p + 32) : *p;
            p++;
        } while (n < sizeof low && ((*p >= 'a' && *p <= 'z') || (*p >= 'A' && *p <= 'Z' && !(p[-1] >= 'a' && p[-1] <= 'z'))));
        for (size_t i = 0; i < sizeof words / sizeof *words; i++) if (ends_in(low, n, words[i].word)) { what = words[i].what; break; }
    }
    return what;
}

/* ------------------------------------------------------------------ collecting */
void boxes_clear(void) { nboxes = boxes_full = boxes_cut = 0; }
void boxes_drop(uint64_t part) {
    int n = 0;
    for (int i = 0; i < nboxes; i++) if (box[i].part != part) box[n++] = box[i];
    nboxes = n;
}
void boxes_take(uint64_t part, const Mesh *m, const Place *p, const uint8_t *row) {
    float c[8][3], r[16];
    if (!box && !(box = malloc(sizeof *box * BOXES_KEPT))) return;
    if (row) for (int i = 0; i < 16; i++) r[i] = ue_float(row + 4 * i);
    for (int k = 0; k < 8; k++) {
        float v[3], w[3];
        for (int i = 0; i < 3; i++) v[i] = m->origin[i] + (k >> i & 1 ? m->half[i] : -m->half[i]);
        if (row) for (int i = 0; i < 3; i++) w[i] = v[0] * r[i] + v[1] * r[4 + i] + v[2] * r[8 + i] + r[12 + i];
        place_turn(p, row ? w : v, c[k]);
        for (int i = 0; i < 3; i++) if (!(fabsf(c[k][i] /= 10) < WORLD_CM / 10)) return;
    }
    Box b = { .cos = 1, .low = c[0][2], .high = c[0][2], .part = part, .what = (uint8_t)m->what };
    float longest = 0.01f; /* of its edges, as they look from above: it lies along that one */
    for (int i = 0; i < 3; i++) {
        float x = c[1 << i][0] - c[0][0], y = c[1 << i][1] - c[0][1], l = hypotf(x, y);
        if (l > longest * 1.01f) longest = l, b.cos = x / l, b.sin = y / l;
    }
    float u0 = INFINITY, u1 = -INFINITY, v0 = INFINITY, v1 = -INFINITY;
    for (int k = 0; k < 8; k++) {
        float u = c[k][0] * b.cos + c[k][1] * b.sin, v = c[k][1] * b.cos - c[k][0] * b.sin;
        u0 = fminf(u0, u), u1 = fmaxf(u1, u), v0 = fminf(v0, v), v1 = fmaxf(v1, v);
        b.low = fminf(b.low, c[k][2]), b.high = fmaxf(b.high, c[k][2]);
    }
    float u = (u0 + u1) / 2, v = (v0 + v1) / 2;
    b.x = u * b.cos - v * b.sin, b.y = u * b.sin + v * b.cos, b.a = (u1 - u0) / 2, b.b = (v1 - v0) / 2;
    float most = fmaxf(b.a, b.b);
    if (most > LARGE || most < SMALL) return;
    if (m->green) {
        b.kind = b.high - b.low >= TREE_CM / 5 ? TREE : GREEN;
        if (b.kind == GREEN && (b.high - b.low < 1.5f || most < 4)) return; /* leaves on the ground */
    }
    if (nboxes == BOXES_KEPT) { boxes_full = 1; return; }
    box[nboxes++] = b;
}

/* ------------------------------------------------------------------ what can be seen from above */
#define CELL 80.0f         /* decimetres */
#define HEADS 16384
#define LINKS_MOST 400000
#define WIDE_MOST 400      /* cells: what covers more is asked every time */
static int by_size(const void *a, const void *b) {
    const Box *p = &box[*(const int *)a], *q = &box[*(const int *)b];
    float s = p->a * p->b + (p->a + p->b) * 0.1f, t = q->a * q->b + (q->a + q->b) * 0.1f;
    return s > t ? -1 : s < t ? 1 : 0;
}
static int by_height(const void *a, const void *b) {
    const Box *p = &box[*(const int *)a], *q = &box[*(const int *)b];
    return p->high > q->high ? -1 : p->high < q->high ? 1 : by_size(a, b);
}
static uint32_t cell(int x, int y) { return ((uint32_t)x * 73856093u ^ (uint32_t)y * 19349663u) % HEADS; }
/* The corners of b lie in a, or almost */
static int within(const Box *b, const Box *a) {
    for (int k = 0; k < 4; k++) {
        float u = k & 1 ? b->a : -b->a, v = k & 2 ? b->b : -b->b;
        float x = b->x + u * b->cos - v * b->sin - a->x, y = b->y + u * b->sin + v * b->cos - a->y;
        if (fabsf(x * a->cos + y * a->sin) > a->a + 3 || fabsf(y * a->cos - x * a->sin) > a->b + 3) return 0;
    }
    return 1;
}
/* Under a roof, or one more floor of the same house: nobody sees it from above. Something low that encloses it hides nothing: it
 * may be the edge of a square. The roof then goes down to where the lowest of them began */
static int hidden(const Box *b, Box *a) {
    if (a->kind != SOLID || !within(b, a)) return 0;
    /* what is skated stays, and the page lets it shine through a roof: a building's box may enclose the square before it. What
     * lies far under a street or a square does not */
    if (b->what >= STAIRS && b->what != POLE && b->kind == SOLID && !((a->what == STREET || a->what == PAVED) && a->high - b->high > 30)) return 0;
    if (a->high - b->high < 30 && !(b->kind == SOLID && b->a * b->b >= 0.8f * a->a * a->b)) return 0;
    if (b->low < a->low) a->low = b->low;
    return 1;
}
static int whole(float x) { return (int)lroundf(x); }
/* Its numbers as they are sent, with the comma before them. How many bytes */
static int row_text(const Box *b, char *to, size_t room) {
    if (b->kind != SOLID) return snprintf(to, room, ",%d,%d,%d,%d,%d", whole(b->x), whole(b->y), whole((b->a + b->b) / 2), whole(b->low), whole(b->high));
    int turned = whole(atan2f(b->sin, b->cos) * 572.9578f);
    return snprintf(to, room, ",%d,%d,%d,%d,%d,%d,%d,%d", whole(b->x), whole(b->y), whole(b->a), whole(b->b), ((turned % 1800) + 1800) % 1800, whole(b->low), whole(b->high), b->what);
}

int boxes_put(Buf *out) {
    typedef struct { int box, next; } Link;
    int *order = malloc(sizeof *order * (size_t)(nboxes + 1)), *head = malloc(sizeof *head * HEADS), n = 0, nlinks = 0, nwide = 0;
    Link *link = malloc(sizeof *link * LINKS_MOST);
    static int wide[2000];
    Box *kept = malloc(sizeof *kept * (size_t)(nboxes + 1)); /* their `low` changes, and the parts of a level come and go */
    if (order && head && link && kept) {
        if (nboxes) memcpy(kept, box, sizeof *kept * (size_t)nboxes);
        for (int i = 0; i < nboxes; i++) order[i] = i;
        for (int i = 0; i < HEADS; i++) head[i] = -1;
        if (nboxes) qsort(order, (size_t)nboxes, sizeof *order, by_height);
        for (int i = 0; i < nboxes; i++) {
            Box *b = &kept[order[i]];
            int gone = 0;
            for (int k = 0; k < nwide && !gone; k++) gone = hidden(b, &kept[wide[k]]);
            int cx = (int)floorf(b->x / CELL), cy = (int)floorf(b->y / CELL);
            for (int k = head[cell(cx, cy)]; k >= 0 && !gone; k = link[k].next) gone = b->kind == GREEN && kept[link[k].box].kind == GREEN ? hypotf(b->x - kept[link[k].box].x, b->y - kept[link[k].box].y) < 12 : hidden(b, &kept[link[k].box]);
            if (gone) continue;
            order[n++] = order[i];
            if (b->kind == SOLID && (b->a < 5 || b->b < 5)) continue; /* hides nothing worth it */
            float w = fabsf(b->a * b->cos) + fabsf(b->b * b->sin), h = fabsf(b->a * b->sin) + fabsf(b->b * b->cos);
            int x0 = (int)floorf((b->x - w) / CELL), x1 = (int)floorf((b->x + w) / CELL), y0 = (int)floorf((b->y - h) / CELL), y1 = (int)floorf((b->y + h) / CELL);
            if (b->kind == TREE) continue;
            if ((x1 - x0 + 1) * (y1 - y0 + 1) > WIDE_MOST) { if (nwide < 2000) wide[nwide++] = order[i]; continue; }
            for (int x = x0; x <= x1; x++) for (int y = y0; y <= y1 && nlinks < LINKS_MOST; y++) {
                int *at = &head[cell(x, y)];
                link[nlinks] = (Link){ order[i], *at }, *at = nlinks++;
            }
        }
        char s[120];
        int fit = 0;
        qsort(order, (size_t)n, sizeof *order, by_size);
        for (int bytes = 0; fit < n && fit < BOXES_MOST && (bytes += row_text(&kept[order[fit]], s, sizeof s)) <= BOXES_ROOM;) fit++;
        boxes_cut = fit < n, n = fit;
        qsort(order, (size_t)n, sizeof *order, by_height);
    }
    /* the lowest first, as they are painted */
    for (int green = 0; green < 2; green++) {
        put(out, green ? "],\"green\":[" : "\"boxes\":[");
        for (int i = n - 1, k = 0; i >= 0; i--) {
            char s[120];
            if ((kept[order[i]].kind != SOLID) != green) continue;
            row_text(&kept[order[i]], s, sizeof s), put(out, "%s", k++ ? s : s + 1);
        }
    }
    put(out, "]");
    free(order), free(head), free(link), free(kept);
    return n;
}
