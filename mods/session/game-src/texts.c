#include "texts.h"
#include "fields.h"
#include <stdlib.h>
#include <string.h>

#define TABLES_MOST 256
#define AT_ONCE 24u      /* objects, or keys, in one step: mostly on pages that are known */
typedef struct {
    char name[64];       /* as its object is called */
    uint64_t at;         /* 0: not met yet */
    int wanted, state;   /* FAILED: it is no table as expected */
    uint32_t n, done;
    int misses;          /* it could not be read so often, and is left alone for a moment */
    uint32_t again_at;
    uint64_t *key;       /* a number out of each key, and with it the entry */
} Table;
static Table table[TABLES_MOST];
static int ntables, walked;
static uint32_t walk_at;
uint32_t texts_news;

void texts_clear(void) {
    for (int i = 0; i < ntables; i++) free(table[i].key);
    memset(table, 0, sizeof table), ntables = walked = 0, walk_at = 0;
}
void texts_again(void) {
    for (int i = 0; i < ntables; i++) if (table[i].state == FAILED) table[i].state = WAIT, table[i].misses = 0, walked = 2; /* one walk is enough then */
}
static Table *named(const char *name) {
    for (int i = 0; i < ntables; i++) if (!strcmp(table[i].name, name)) return &table[i];
    if (ntables == TABLES_MOST) return NULL; /* many times what the game has */
    Table *t = &table[ntables++];
    *t = (Table){ .state = WAIT };
    return strcpy(t->name, name), t;
}
static uint64_t number_of(const uint8_t *w, uint32_t n) {
    uint64_t h = 14695981039346656037ull;
    for (uint32_t i = 0; i < 2 * n; i++) h = (h ^ w[i]) * 1099511628211ull;
    return h;
}
static int key_read(const uint8_t *s, uint64_t *number) {
    uint8_t w[2 * 256];
    uint32_t n = g32(s + 8);
    if (n < 2 || n > 256 || n > g32(s + 12) || !ue_ptr(g64(s)) || !ue_still(g64(s), w, 2 * n)) return 0;
    return *number = number_of(w, n - 1), 1;
}
static int entry_get(uint64_t entry, char *out, size_t room, uint64_t *of) {
    uint8_t e[ENTRY_SHOWN + 8], s[16];
    if (!ue_ptr(entry) || (entry & 7) || !ue_still(entry, e, sizeof e) || !ue_ptr(*of = g64(e))) return 0;
    if (ue_ptr(g64(e + ENTRY_SHOWN)) && ue_still(g64(e + ENTRY_SHOWN), s, sizeof s) && ue_words(s, out, room)) return 1;
    return ue_words(e + ENTRY_SOURCE, out, room);
}

int texts_get(const uint8_t *ftext, char *out, size_t room) {
    uint8_t d[TEXT_KEY + 8], k[KEY_ENTRY + 8];
    char id[256];
    uint64_t key, of;
    out[0] = 0;
    if (!ue_ptr(g64(ftext))) return FAILED;
    if (!ue_still(g64(ftext), d, sizeof d) || !ue_ptr(key = g64(d + TEXT_KEY)) || (key & 7) || !ue_still(key, k, sizeof k) || g64(k) != key) return ue_text(ftext, out, room) ? SHOW : FAILED;
    if (!ue_long_name(k + KEY_TABLE, id, sizeof id)) return FAILED;
    char *name = strrchr(id, '.');
    name = name ? name + 1 : id;
    Table *t = strlen(name) < 64 ? named(name) : NULL;
    if (entry_get(g64(k + KEY_ENTRY), out, room, &of)) {
        if (t && !t->at) t->at = of;
        return SHOW;
    }
    uint64_t want;
    if (!t || !key_read(k + KEY_STRING, &want)) return FAILED;
    t->wanted = 1;
    if (t->state != SHOW) return t->state;
    for (uint32_t i = 0; i < t->n; i++) if (t->key[2 * i] == want && t->key[2 * i + 1]) return entry_get(t->key[2 * i + 1], out, room, &of) && of == t->at ? SHOW : FAILED;
    return FAILED;
}

static int near(const Table *t) { return t->wanted && t->state == WAIT && t->at && !(t->misses && (int32_t)(plat_ms() - t->again_at) < 0); }
int texts_near(void) {
    for (int i = 0; i < ntables; i++) if (near(&table[i])) return 1;
    return 0;
}
static int lost(void) { /* one is asked for that was met nowhere yet */
    for (int i = 0; i < ntables; i++) if (table[i].wanted && table[i].state == WAIT && !table[i].at) return 1;
    return 0;
}
int texts_busy(void) { return texts_near() || lost(); }
static void missed(Table *t) { /* one bad moment is none yet */
    free(t->key), t->key = NULL, t->n = t->done = 0, t->again_at = plat_ms() + 1000;
    if (++t->misses >= 5) t->state = FAILED, texts_news++, plat_log("texts: %s is no table as expected", t->name);
}
static void table_look(Table *t) {
    static uint8_t rows[AT_ONCE * TABLE_ENTRY];
    uint8_t m[16];
    uint64_t at;
    int n = mem_read(t->at + TABLE_ROWS, m, sizeof m) ? ue_list(m, TABLE_ENTRIES_MOST, &at) : -1;
    if (n > 0 && !t->key) t->key = calloc((size_t)n, 16), t->n = (uint32_t)n;
    if (n <= 0 || !t->key || (uint32_t)n != t->n) { /* it grows while the game starts: from the beginning then */
        if (n <= 0) { missed(t); return; }
        free(t->key), t->key = NULL, t->n = t->done = 0;
        return;
    }
    uint32_t left = t->n - t->done, k = left < AT_ONCE ? left : AT_ONCE;
    if (!ue_still(at + (uint64_t)t->done * TABLE_ENTRY, rows, k * TABLE_ENTRY)) { missed(t); return; }
    for (uint32_t i = 0; i < k; i++) { /* some rows may be empty */
        uint64_t *to = t->key + 2 * (t->done + i);
        if (key_read(rows + i * TABLE_ENTRY, to)) to[1] = g64(rows + i * TABLE_ENTRY + 16);
    }
    if ((t->done += k) == t->n) t->state = SHOW, texts_news++, plat_log("texts: %s has %u", t->name, t->n);
}
void texts_look(void) {
    static uint64_t not_it[4096];
    uint64_t row[AT_ONCE];
    for (int i = 0; i < ntables; i++) if (near(&table[i])) { table_look(&table[i]); return; }
    if (!lost()) return;
    if (!walk_at) memset(not_it, 0, sizeof not_it);
    uint32_t all = ue_objects(), n = ue_rows(walk_at, row, AT_ONCE);
    for (uint32_t i = 0; i < n; i++) {
        uint8_t h[OBJ_HEAD], t[8];
        char name[64];
        if (!ue_ptr(row[i]) || !ue_still(row[i], h, sizeof h) || g32(h + OBJ_INDEX) != walk_at + i || (g32(h + OBJ_FLAGS) & FLAG_DEFAULTS)) continue;
        uint64_t cls = g64(h + OBJ_CLASS), *slot = &not_it[(cls >> 4 ^ cls >> 13) % 4096];
        if (*slot == cls) continue;
        if (!ue_is(row[i], TABLE_CLASS)) { *slot = cls; continue; }
        if (!ue_name(h + OBJ_NAME, name) || !mem_read(row[i] + TABLE_AT, t, 8) || !ue_ptr(g64(t))) continue;
        Table *known = named(name);
        if (known && !known->at) known->at = g64(t);
    }
    walk_at += n ? n : AT_ONCE;
    if (walk_at < all) return;
    walk_at = 0;
    if (++walked < 3) return; /* one may have been loaded behind the walk */
    for (int i = 0; i < ntables; i++) if (table[i].wanted && !table[i].at && table[i].state == WAIT) table[i].state = FAILED, texts_news++, plat_log("texts: no table %s", table[i].name);
}
