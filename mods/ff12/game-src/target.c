/* Whom each of the party on the field is about to act on. The game's way there, through handles that may point to
 * somebody gone, is Cybranfox's finding: targetState in ThorCompanion-core.lua (MIT), see NOTICES.md. Reads at most
 * SCAN + 8 for each of four fighters, so a look stays far below the budget. */
#include "core.h"
#include <string.h>

#define MAX_ACTORS 1024
#define SCAN 24u            /* actors looked at in one look, while somebody's is not known */
#define AGAIN_MS 3000u      /* after all of them were looked at in vain */

static uint64_t pool;
static uint32_t actors, scan_at, scan_end;
static int slot[0x28];      /* a person's place in the pool, -1 unknown */

void target_forget(void) { pool = 0, actors = scan_at = 0, scan_end = 0; }

static int ptr(uint64_t va, uint64_t *v) { uint8_t b[8]; if (!mem_read(va, b, 8)) return 0; *v = g64(b); return 1; }
static uint64_t record_of(uint32_t id) { return at(SAVE) + MEMBERS + (uint64_t)id * MEMBER_N; }
static uint64_t actor(uint32_t i) { return pool + (uint64_t)i * ACTOR_N; }

/* the actor behind a handle; 0 when it is gone */
static uint64_t resolve(uint32_t h, const uint8_t *handles) {
    uint32_t kind = h >> 16 & 15, index = h & 0xFFFF, age = h >> 20 & 0x7FF;
    uint8_t w[0x38], n[4];
    uint64_t one;
    if (!h || kind >= 5) return 0;
    const uint8_t *m = handles + kind * HANDLE_CLASS;
    uint64_t list = g64(m + 8);
    if (!g64(m) || !list || !(m[0x10] & 1) || (int32_t)index >= (int32_t)g32(m + 0x20)) return 0;
    if (!mem_read(list, n, 4) || (int32_t)index >= (int32_t)g32(n)) return 0;
    if (!ptr(list + 8 + 8ull * index, &one) || !one || !mem_read(one, w, sizeof w) || g16(w + 0x16) != age) return 0;
    return g64(w + 0x30);
}

static void find(const Fighter *f, int n) {
    uint32_t now = plat_ms();
    uint64_t of;
    int unknown = 0;
    for (int i = 0; i < n; i++) {
        int *s = &slot[f[i].id];
        if (*s >= 0 && ((uint32_t)*s >= actors || !ptr(actor((uint32_t)*s) + A_RECORD, &of) || of != record_of(f[i].id))) *s = -1;
        unknown += *s < 0;
    }
    if (!unknown || (scan_end && now - scan_end < AGAIN_MS)) return;
    scan_end = 0;
    for (uint32_t k = 0; k < SCAN && scan_at < actors; k++, scan_at++) {
        if (!ptr(actor(scan_at) + A_RECORD, &of) || !of) continue;
        for (int i = 0; i < n; i++) if (slot[f[i].id] < 0 && of == record_of(f[i].id)) slot[f[i].id] = (int)scan_at;
    }
    if (scan_at >= actors) scan_at = 0, scan_end = now | 1;
}

int target_look(Buf *b, const Fighter *f, int n, const uint8_t *handles) {
    uint8_t a[ACTORS_N], on;
    struct { uint32_t h, hp, max, level; uint8_t is[4]; uint32_t by[4]; int nby, first; } foe[4];
    int foes = 0;
    if (!mem_read(at(ACTORS), a, sizeof a) || !mem_read(at(TARGETS_ON), &on, 1)) return 0;
    uint32_t count = g32(a + 0x18);
    if (g64(a) != pool) {
        pool = g64(a), scan_at = 0, scan_end = 0;
        memset(slot, -1, sizeof slot);
    }
    /* it changes whenever a monster comes or goes: who was found stays found */
    actors = count <= MAX_ACTORS ? count : 0;
    if (scan_at >= actors) scan_at = 0;
    if (pool && actors && on & 0x10) {
        find(f, n);
        for (int i = 0; i < n; i++) {
            uint8_t h[4], r[MEMBER_N];
            uint64_t whom, record;
            int k = 0;
            if (slot[f[i].id] < 0 || !mem_read(actor((uint32_t)slot[f[i].id]) + A_TARGET, h, 4) || !g32(h)) continue;
            while (k < foes && foe[k].h != g32(h)) k++;
            if (k == foes) {
                if (!(whom = resolve(g32(h), handles)) || !ptr(whom + A_RECORD, &record) || !mem_read(record, r, sizeof r)) continue;
                if (r[M_ENEMY] != 1 || !health(r, &foe[k].hp, &foe[k].max) || !foe[k].hp) continue;
                foe[k].h = g32(h), foe[k].level = r[M_LEVEL], foe[k].nby = 0, foe[k].first = 0;
                memcpy(foe[k].is, r + M_AFFINITY, 4);
                foes++;
            }
            foe[k].by[foe[k].nby++] = f[i].id, foe[k].first |= f[i].leader;
        }
    }
    put(b, "\"foes\":[");
    int out = 0;
    for (int turn = 1; turn >= 0; turn--) /* the leader's first */
        for (int k = 0; k < foes; k++) {
            if (foe[k].first != turn) continue;
            put(b, "%s{\"handle\":%u,\"hp\":%u,\"maxHp\":%u", out++ ? "," : "", foe[k].h, foe[k].hp, foe[k].max);
            if (foe[k].level) put(b, ",\"level\":%u", foe[k].level);
            put(b, ",\"weak\":%u,\"absorb\":%u,\"half\":%u,\"immune\":%u,\"by\":[", foe[k].is[0], foe[k].is[1], foe[k].is[2], foe[k].is[3]);
            for (int i = 0; i < foe[k].nby; i++) put(b, "%s%u", i ? "," : "", foe[k].by[i]);
            put(b, "]}");
        }
    put(b, "]");
    return 1;
}
