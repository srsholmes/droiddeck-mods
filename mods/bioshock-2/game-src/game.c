/* Reads BioShock 2 Remastered from outside and tells the page what it read. It only ever reads. Every round starts from the
 * engine, so nothing is followed that a loading screen may have thrown away. addr.h says where things are, ue.c compares
 * that with the game's own list of fields before it is used. */
#include "addr.h"
#include "ue.h"
#include <stdio.h>
#include <string.h>

#define EXPORTER "0.1.0"
#ifndef SETTLE_MS
#define SETTLE_MS 10000u  /* the game's start is left alone */
#endif
#ifndef TICK_MS
#define TICK_MS 500u      /* each time the health and EVE, and one of the four other parts */
#endif
#ifndef RETRY_MS
#define RETRY_MS 10000u   /* a part that failed is tried again after this long */
#endif
#ifndef PATIENCE_MS
#define PATIENCE_MS 15000u /* a part has failed when it did so for this long: a new level is not complete at once */
#endif
#ifndef GONE_MS
#define GONE_MS 30000u    /* nobody played for this long: the menu, or a very long loading screen */
#endif

enum { HELLO, STEPS, STATUS, VITALS, KITS, GOALS, PLACE, WEAPONS, GENES, NTOPICS };
enum { ATTACHED, BUILD, LAYOUT, PLAYER_S, GOALS_S, PLACE_S, WEAPONS_S, GENES_S };

const Helper *helper(void) {
    static const char *const watch[] = { EXE_NAME, NULL };
    static const char *const topics[] = { "hello", "steps", "status", "vitals", "kits", "goals", "place", "weapons", "genes", NULL };
    static const char *const names[] = { "attached", "build", "layout", "player", "goals", "place", "weapons", "genes", NULL };
    static const Helper h = {
        .title = "BioShock 2 Remastered", .version = EXPORTER, .starter = EXE_NAME, .game = EXE_NAME, .watch = watch,
        .linger_ms = 5000,
        .log = "BIO2DS.log", .port = 27498,
        .topics = topics, .steps = names, .steps_topic = STEPS, .calls = 120, .bytes = 500000, .top = TOP_32,
    };
    return &h;
}

static uint32_t base, pawn;
static uint8_t me[PLAYER_N];                /* the player, copied once a round */
static const char *stage;
static char level_name[64];                 /* the level's file, such as "Prelude-2"; "" when unknown */

static void status(const char *now) {
    if (!stage || strcmp(now, stage)) plat_log("status: %s", now);
    stage = now;
    Buf b = begin();
    put(&b, "\"stage\":\"%s\"", now);
    set(STATUS, &b);
}

/* ------------------------------------------------------------------ helpers */
static int block(uint32_t obj, void *out, uint32_t n) { return obj >= 0x10000 && mem_read(obj, out, n); }

/* What a part found: SHOW it, WAIT (a class is still being checked, or not everything has been read yet), or it FAILED. */
enum { FAILED, SHOW, WAIT };
static int of_class(int cls, uint32_t class_ptr) {
    if (ue_is(cls, class_ptr)) return SHOW;
    return ue_from(cls, class_ptr) && !ue_bad(cls) ? WAIT : FAILED;
}
/* an object of this class. SHOW: `out` holds its first n bytes */
static int object(int cls, uint32_t obj, uint8_t *out, uint32_t n) {
    return block(obj, out, n) ? of_class(cls, g32(out + OBJ_CLASS)) : FAILED;
}
/* the player's own keeper of something; at the very start there may be none yet, which is no failure */
static int keeper(int cls, uint32_t at_me, uint8_t *out, uint32_t n) { return g32(me + at_me) ? object(cls, g32(me + at_me), out, n) : WAIT; }
#define NEED(call) do { int r_ = (call); if (r_ != SHOW) return r_; } while (0)

/* a list of pointers or names of `size` bytes each: how many were read into out, -1 when it makes no sense */
static int row(const uint8_t *head, uint8_t *out, int most, uint32_t size) {
    uint32_t at;
    int n = ue_list(head, most, &at);
    return n > 0 && !mem_read(at, out, (uint32_t)n * size) ? -1 : n;
}
static void field_text(Buf *b, const char *key, const char *s) {
    if (s[0]) put(b, ",\"%s\":", key), put_text(b, s);
}
/* A number the game keeps as a float, rounded up: what is above 0 must not look like 0. -1: makes no sense */
static int whole(uint32_t bits, const char *what) {
    float v;
    memcpy(&v, &bits, 4);
    if (!(v > -100000.f && v <= 10000.f)) return odd(what, bits), -1;
    int n = (int)v;
    return v <= 0 ? 0 : n + (v > (float)n);
}

/* One look meets this many new things at most, so that a full bag does not hold up the link. A part that has more to read
 * says WAIT and has the next turn as well: what it has met is known by then. */
#define NEW_MOST 20
static int full(void) { return ue_cost > NEW_MOST; }
static int again;                           /* this look goes on with the last one */

/* Names and texts of kinds of things (ammunition, plasmids: the class itself) and of single ones (weapons' upgrades).
 * They stay the same for as long as a level is loaded, so each is read once. Three bytes a letter are enough for any language. */
#define TEXT_N (3 * TEXT_MOST)
typedef struct { uint32_t at, points; uint8_t gene[8]; int track; char id[64], name[192], text[TEXT_N], effect[TEXT_N / 2]; } Info;
static Info info[400];                      /* 120 plasmids and tonics, and far more ammunition and upgrades than the game has */
static int ninfo;
static void forget_texts(void) { ninfo = 0; }
/* NULL when it has to be read; *r is WAIT when that has to be later */
static Info *info_of(uint32_t at, int *r) {
    for (int i = 0; i < ninfo; i++) if (info[i].at == at) return *r = SHOW, &info[i];
    *r = full() ? WAIT : FAILED;
    ue_cost++;
    return NULL;
}
static Info *info_new(uint32_t at) {
    if (ninfo == (int)(sizeof info / sizeof *info)) return NULL; /* never seen: the game has fewer */
    Info *n = &info[ninfo];
    memset(n, 0, sizeof *n), n->at = at;
    return n;
}
/* What the game calls the things of this class */
static const Info *kind_info(uint32_t cls, int *r) {
    uint8_t h[ITEM_NAME_AT + 12 - ITEM_TEXT_AT];
    Info *n = info_of(cls, r);
    if (n || *r == WAIT) return n;
    if ((*r = of_class(ITEM, cls)) != SHOW) return NULL;
    *r = FAILED;
    if (!(n = info_new(cls)) || !ue_class_name(cls, n->id) || !ue_default(cls, ITEM_TEXT_AT, h, sizeof h) ||
        !ue_text(h, n->text, sizeof n->text) || !ue_text(h + (ITEM_NAME_AT - ITEM_TEXT_AT), n->name, sizeof n->name)) return NULL;
    return *r = SHOW, ninfo++, n;
}

/* ------------------------------------------------------------------ the parts */
static void vitals(void) {
    int hp = whole(g32(me + HEALTH_AT), "health"), max = whole(g32(me + HEALTH_MAX_AT), "the most health");
    int eve = whole(g32(me + EVE_AT), "EVE"), eve_max = whole(g32(me + EVE_MAX_AT), "the most EVE");
    int dollars = (int)g32(me + DOLLARS_AT), adam = (int)g32(me + ADAM_AT), some = 0;
    Buf b = begin();
#define TELL(key, ok, v) if (ok) put(&b, "%s\"" key "\":%d", some++ ? "," : "", v)
    TELL("health", hp >= 0, hp);
    TELL("maxHealth", max > 0 && hp <= max, max); /* a tonic may lift it for a while */
    TELL("eve", eve >= 0, eve);
    TELL("maxEve", eve_max > 0 && eve <= eve_max, eve_max);
    TELL("dollars", dollars >= 0 && dollars < 1000000, dollars);
    TELL("adam", adam >= 0 && adam < 1000000, adam);
#undef TELL
    set(VITALS, &b);
}

/* A goal and its parts, one after the other */
#define QUESTS_MOST 60                      /* shown */
#define QUESTS_ALL 256                      /* the game makes all of them at its start, about 110, and hides what is to come */
#define QUESTS_LOOK 40                      /* so many are looked through at a time, to stay within what may be read */
#define QUEST_DEPTH 3
static Buf goals_b;                         /* begin() has one buffer, and nothing else is begun while this is filled */
static int goals_n, goals_met;
static int hint_of(const uint8_t *q, char *out, uint32_t size) {
    uint8_t rows[24 * HINT_N];
    int n = row(q + QUEST_HINTS_AT, rows, 24, HINT_N);
    out[0] = 0;
    if (n < 0) return FAILED;
    if (!g32(q + QUEST_HINT_AT)) return !n || ue_text(rows + 8, out, size) ? SHOW : FAILED; /* None: the game's own page shows the first */
    for (int i = 0; i < n; i++) if (!memcmp(rows + i * HINT_N, q + QUEST_HINT_AT, 8)) return ue_text(rows + i * HINT_N + 8, out, size) ? SHOW : FAILED;
    return SHOW;
}
/* depth: as the page shows it; in: how many lists deep, which also grows in one without a name */
static int quest(uint32_t at, int depth, int in, uint32_t now) {
    static char text[TEXT_N];
    uint8_t q[QUEST_REPLACED_AT + 4], parts[4 * 24];
    char name[600];
    if (in > 6 || ++goals_met > 200) return SHOW; /* goals that lead back to themselves */
    NEED(object(QUEST, at, q, sizeof q));
    int done = (g32(q + QUEST_DONE_AT) & QUEST_DONE_BIT) != 0;
    if (g32(q + QUEST_HIDDEN_AT) & QUEST_HIDDEN_BIT || g32(q + QUEST_REPLACED_AT) || (done && !depth)) return SHOW; /* what the game does not show, and what is over */
    if (!ue_text(q + QUEST_NAME_AT, name, sizeof name)) return FAILED;
    if (name[0]) {
        if (goals_n >= QUESTS_MOST) return SHOW;
        put(&goals_b, "%s{\"depth\":%d,\"name\":", goals_n++ ? "," : "", depth), put_text(&goals_b, name);
        if (!ue_text(q + QUEST_TEXT_AT, text, sizeof text)) return FAILED;
        field_text(&goals_b, "text", text);
        NEED(hint_of(q, text, sizeof text));
        field_text(&goals_b, "hint", text);
        int of = (int)g32(q + QUEST_OF_AT), n = (int)g32(q + QUEST_N_AT);
        if (of > 1 && of < 1000 && n >= 0 && n <= of) put(&goals_b, ",\"n\":%d,\"of\":%d", n, of);
        put(&goals_b, ",\"current\":%s,\"done\":%s}", at == now ? "true" : "false", done ? "true" : "false");
        depth++;
    }
    if (depth > QUEST_DEPTH || done) return SHOW;
    int n = row(q + QUEST_PARTS_AT, parts, 24, 4);
    if (n < 0) return FAILED;
    for (int i = 0; i < n; i++) if (g32(parts + 4 * i)) NEED(quest(g32(parts + 4 * i), depth, in + 1, now));
    return SHOW;
}
static int goals(void) {
    static uint8_t shown[QUESTS_ALL];
    static int looked;
    uint8_t o[QUEST_NOW_AT + 4], list[4 * QUESTS_ALL], q[QUEST_REPLACED_AT + 4];
    NEED(keeper(QUESTS, QUESTS_OF_AT, o, sizeof o));
    int n = row(o + QUEST_LIST_AT, list, QUESTS_ALL, 4);
    if (n < 0) return FAILED;
    if (!again) looked = 0;
    for (int left = QUESTS_LOOK; looked < n; looked++) {
        uint32_t at = g32(list + 4 * looked);
        if (!left--) return ue_cost = NEW_MOST + 1, WAIT;
        shown[looked] = 0;
        if (!at) continue;
        NEED(object(QUEST, at, q, sizeof q));
        shown[looked] = !(g32(q + QUEST_HIDDEN_AT) & QUEST_HIDDEN_BIT);
    }
    goals_b = begin(), goals_n = goals_met = 0;
    put(&goals_b, "\"list\":[");
    for (int i = 0; i < n; i++) if (shown[i] && g32(list + 4 * i)) NEED(quest(g32(list + 4 * i), 0, 0, g32(o + QUEST_NOW_AT)));
    put(&goals_b, "]");
    set(GOALS, &goals_b);
    return SHOW;
}

#define ROOMS_MOST 160
static int place(void) {
    uint8_t head[12], rows[ROOMS_MOST * ROOM_N];
    char title[192], room[64] = "", name[64];
    uint32_t level = g32(me + LEVEL_AT);
    if (!mem_read(level + LEVEL_ROOMS_AT, head, 12)) return FAILED;
    int n = row(head, rows, ROOMS_MOST, ROOM_N), told = 0;
    if (n < 0 || !mem_read(level + LEVEL_TITLE_AT, head, 12) || !ue_text(head, title, sizeof title)) return FAILED;
    if (g32(me + ROOM_AT) && !ue_name(me + ROOM_AT, room)) return FAILED;
    Buf b = begin();
    put(&b, "\"level\":"), put_text(&b, level_name);
    field_text(&b, "title", title), field_text(&b, "room", room);
    put(&b, ",\"of\":%d,\"seen\":[", n);
    for (int i = 0; i < n; i++) {
        const uint8_t *e = rows + i * ROOM_N;
        if (!(g32(e + ROOM_VISITED) << 1) && memcmp(e, me + ROOM_AT, 8)) continue; /* 0.0: never been there */
        if (full()) return WAIT;
        if (!ue_name(e, name)) return FAILED;
        put(&b, "%s{\"id\":", told++ ? "," : ""), put_text(&b, name);
        put(&b, ",\"floor\":%d}", (int)g32(e + ROOM_FLOOR));
    }
    put(&b, "]");
    set(PLACE, &b);
    return SHOW;
}

/* What is in the bag: how many of each kind */
static struct { uint32_t cls, n; } bag[SLOTS];
static int nbag, counted;                  /* counted: all of it, in this look or the one it goes on with */
static int stock(void) {
    uint8_t o[BAG_SLOTS_AT + 4 * SLOTS], s[STACK_N_AT + 4];
    uint32_t kits = 0, hypos = 0;
    NEED(keeper(STOCK, STOCK_OF_AT, o, STOCK_BAG_AT + 4));
    if (!g32(o + STOCK_BAG_AT)) return WAIT;
    NEED(object(BAG, g32(o + STOCK_BAG_AT), o, sizeof o));
    nbag = 0;
    for (int i = 0; i < SLOTS; i++) {
        uint32_t at = g32(o + BAG_SLOTS_AT + 4 * i);
        if (!at) continue;
        NEED(object(STACK, at, s, sizeof s));
        uint32_t cls = g32(s + STACK_CLASS_AT), n = g32(s + STACK_N_AT);
        if (!cls || n > 100000) { if (cls) odd("a stack", n); continue; }
        if (full()) return WAIT;
        if (ue_from(KIT, cls)) kits += n;
        if (ue_from(HYPO, cls)) hypos += n;
        bag[nbag].cls = cls, bag[nbag++].n = n;
    }
    Buf b = begin();
    put(&b, "\"firstAid\":%u,\"eve\":%u", kits, hypos);
    set(KITS, &b);
    return counted = 1, SHOW;
}

/* Upgrades of a weapon, only those that were bought */
static int upgrades(Buf *b, const uint8_t *weapon) {
    uint8_t list[4 * 12], o[STAT_POINTS_AT + 4], texts[12 * 6];
    int n = row(weapon + WEAPON_STATS_AT, list, 12, 4), told = 0;
    if (n < 0) return FAILED;
    for (int i = 0; i < n; i++) {
        uint32_t at = g32(list + 4 * i);
        if (!at) continue;
        NEED(object(STAT, at, o, sizeof o));
        int points = (int)g32(o + STAT_POINTS_AT), r;
        if (points <= 0) continue;
        Info *u = info_of(at, &r);
        if (!u || u->points != (uint32_t)points) { /* one more was bought: another text */
            if (r == WAIT) return WAIT;
            int k = row(o + STAT_TEXTS_AT, texts, 6, 12), new = !u;
            if (k < 0 || (new && !(u = info_new(at))) || !ue_text(o + STAT_NAME_AT, u->name, sizeof u->name)) return FAILED;
            if (k && !ue_text(texts + 12 * ((points > k ? k : points) - 1), u->text, sizeof u->text)) return FAILED;
            u->points = (uint32_t)points, ninfo += new;
        }
        if (!u->name[0]) continue;
        put(b, "%s{\"name\":", told++ ? "," : ""), put_text(b, u->name);
        field_text(b, "text", u->text), put(b, "}");
    }
    return SHOW;
}
static int weapons(void) {
    static Buf b;
    uint8_t list[4 * 40], w[WEAPON_SLOT_AT + 4], kinds[4 * 6], o[HELD_AT + 4];
    char id[64], name[192], held[64] = "";
    uint32_t now = 0, hands = g32(me + HANDS_OF_AT);
    int n, told = 0;
    if (!again) counted = 0;
    if (!counted) NEED(stock());
    if (hands) {
        NEED(object(HANDS, hands, o, sizeof o));
        now = g32(o + HELD_AT);
    }
    if ((n = row(me + HOLDABLES_AT, list, 40, 4)) < 0) return FAILED;
    b = begin();
    put(&b, "\"list\":[");
    for (int i = 0; i < n; i++) {
        uint32_t at = g32(list + 4 * i), cls;
        if (!at) continue;
        if (full()) return WAIT;
        if (!mem_u32(at + OBJ_CLASS, &cls)) return FAILED;
        if (!ue_from(PWEAPON, cls)) continue; /* what the plasmids use is in the same list */
        NEED(object(PWEAPON, at, w, sizeof w));
        NEED(of_class(WEAPON, cls));
        if (!ue_class_name(cls, id) || !ue_text(w + WEAPON_NAME_AT, name, sizeof name)) return FAILED;
        put(&b, "%s{\"id\":", told++ ? "," : ""), put_text(&b, id);
        field_text(&b, "name", name);
        put(&b, ",\"slot\":%d", (int)g32(w + WEAPON_SLOT_AT));
        if (at == now) strcpy(held, id);
        int uses = (g32(w + WEAPON_NEEDS_AT) & WEAPON_NEEDS_BIT) != 0, loaded = (int)g32(w + WEAPON_LOADED_AT), k = 0, some = 0;
        if (uses && loaded >= 0 && loaded < 100000) put(&b, ",\"loaded\":%d", loaded);
        put(&b, ",\"ammo\":[");
        if ((k = row(w + WEAPON_KINDS_AT, kinds, 6, 4)) < 0) return FAILED;
        /* during some attacks the drill takes nothing, or something that is none of its kinds: it still has its fuel */
        uses |= k && g32(w + WEAPON_KIND_AT);
        for (int a = 0; a < k && uses; a++) {
            uint32_t kind = g32(kinds + 4 * a), have = 0;
            int r;
            if (!kind) continue;
            const Info *t = kind_info(kind, &r);
            if (!t) return r;
            for (int s = 0; s < nbag; s++) if (bag[s].cls == kind) have += bag[s].n;
            put(&b, "%s{\"id\":", some++ ? "," : ""), put_text(&b, t->id);
            field_text(&b, "name", t->name), field_text(&b, "text", t->text);
            put(&b, ",\"n\":%u,\"on\":%s}", have, kind == g32(w + WEAPON_KIND_AT) ? "true" : "false");
        }
        put(&b, "],\"upgrades\":[");
        NEED(upgrades(&b, w));
        put(&b, "]}");
    }
    put(&b, "]");
    field_text(&b, "held", held);
    set(WEAPONS, &b);
    return SHOW;
}

/* Plasmids and tonics. The game knows them by name, which is that of their class; the texts are the values a class starts with. */
#define GENES_MOST 120
#define WORN_MOST 24
static unsigned genes_looks;
/* NULL with *r == SHOW: the game has no texts for it, or not yet. A few of those are looked for again at each look */
static const Info *gene_info(const uint8_t *name, int *r) {
    uint8_t o[PLASMID_EFFECT_AT + 12 - ITEM_TEXT_AT];
    int i = 0;
    while (i < ninfo && memcmp(info[i].gene, name, 8)) i++;
    Info *n = &info[i];
    *r = SHOW;
    if (i < ninfo && (n->at || again || (genes_looks + (unsigned)i) % 4)) return n->at ? n : NULL;
    if (full()) return *r = WAIT, NULL;
    ue_cost += 5;
    uint32_t at = ue_class(name);
    if (at && !ue_from(PLASMID, at)) odd("a plasmid that is none", at), at = 0;
    if (at && ((*r = of_class(PLASMID, at)) != SHOW || (*r = of_class(ITEM, at)) != SHOW)) return NULL;
    *r = FAILED;
    if (i == ninfo && !(n = info_new(0))) return NULL;
    memcpy(n->gene, name, 8);
    if (at && (!ue_default(at, ITEM_TEXT_AT, o, sizeof o) || !ue_text(o + (ITEM_NAME_AT - ITEM_TEXT_AT), n->name, sizeof n->name) ||
               !ue_text(o, n->text, sizeof n->text) || !ue_text(o + (PLASMID_EFFECT_AT - ITEM_TEXT_AT), n->effect, sizeof n->effect))) return NULL;
    if (at) n->track = o[PLASMID_TRACK_AT - ITEM_TEXT_AT];
    n->at = at;
    if (i == ninfo) ninfo++;
    return *r = SHOW, at ? n : NULL;
}
static int put_gene(Buf *b, const uint8_t *name, int worn, int track, int *told) {
    char id[64];
    int r;
    if (!g32(name)) return SHOW; /* an empty slot */
    if (full()) return WAIT;
    if (!ue_name(name, id)) return FAILED;
    const Info *n = gene_info(name, &r);
    if (r != SHOW) return r;
    put(b, "%s{\"id\":", (*told)++ ? "," : ""), put_text(b, id);
    if (n) {
        field_text(b, "name", n->name), field_text(b, "text", n->text);
        if (n->effect[0] && strcmp(n->effect, n->text)) field_text(b, "effect", n->effect);
        if (!track) track = n->track;
    }
    if (track == 1 || track == 2) put(b, ",\"kind\":\"%s\"", track == 1 ? "plasmid" : "tonic");
    put(b, ",\"worn\":%s}", worn ? "true" : "false");
    return SHOW;
}
static int genes(void) {
    static Buf b;
    static uint8_t owned[GENES_MOST * 8];
    uint8_t o[TRACKS_AT + 4 * 3], t[TRACK_OPEN_AT + 4], worn[2][WORN_MOST * 8];
    int n, nworn[2], open[2], told = 0;
    NEED(keeper(PLASMIDS, PLASMIDS_OF_AT, o, sizeof o));
    if ((n = row(o + OWNED_AT, owned, GENES_MOST, 8)) < 0) return FAILED;
    if (!again) genes_looks++;
    for (int k = 0; k < 2; k++) {
        if (!g32(o + TRACKS_AT + 4 * (k + 1))) return WAIT;
        NEED(object(TRACK, g32(o + TRACKS_AT + 4 * (k + 1)), t, sizeof t));
        open[k] = (int)g32(t + TRACK_OPEN_AT);
        if ((nworn[k] = row(t + TRACK_WORN_AT, worn[k], WORN_MOST, 8)) < 0 || open[k] < 0 || open[k] > 100) return FAILED;
    }
    b = begin();
    put(&b, "\"plasmidSlots\":%d,\"tonicSlots\":%d,\"list\":[", open[0], open[1]);
    for (int k = 0; k < 2; k++) for (int i = 0; i < nworn[k]; i++) NEED(put_gene(&b, worn[k] + 8 * i, 1, k + 1, &told));
    for (int i = 0; i < n; i++) {
        int on = 0;
        for (int k = 0; k < 2; k++) for (int j = 0; j < nworn[k]; j++) on |= !memcmp(worn[k] + 8 * j, owned + 8 * i, 8);
        if (!on) NEED(put_gene(&b, owned + 8 * i, 0, 0, &told));
    }
    put(&b, "]");
    set(GENES, &b);
    return SHOW;
}

/* ------------------------------------------------------------------ one look at the game */
/* The player, 0 when there is none now. As the game's own loop finds them: engine, its client, the first window */
static int find_player(uint32_t *out) {
    uint8_t o[CONTROL_PAWN_AT + 4], head[12];
    uint32_t at;
    *out = 0;
    if (!mem_u32(base + ENGINE_AT, &at)) return 0;
    if (at < 0x10000 || !mem_u32(at + ENGINE_CLIENT, &at) || at < 0x10000 || !mem_read(at + CLIENT_WINDOWS, head, 12)) return 1;
    int n = ue_list(head, 8, &at);
    if (n < 1 || !mem_u32(at, &at) || at < 0x10000 || !mem_u32(at + WINDOW_CONTROLLER, &at) || !block(at, o, sizeof o)) return 1;
    int r = of_class(CONTROL, g32(o + OBJ_CLASS));
    if (r == SHOW || ue_bad(CONTROL)) *out = g32(o + CONTROL_PAWN_AT); /* a bad one is told below */
    return 1;
}

/* Which level is played, by the name of the file it came from. The menu is one of them, and so are the add-ons. */
enum { PLAYED = WAIT + 1, MENU, OTHER };
static uint32_t level_time;
static int where(char name[64]) {
    /* the trials around the main story, by their files */
    static const char *const trials[] = { "Eden_CellBlock", "GalleryCarousel", "GhettoMarket", "PreludePool", "RedlightChurch", "WelcomeBackMaintenance" };
    uint8_t o[LEVEL_TIME_AT + 4], up[OBJ_NAME + 8];
    uint32_t w = g32(me + LEVEL_AT);
    name[0] = 0;
    NEED(object(LEVELINFO, w, o, sizeof o));
    level_time = g32(o + LEVEL_TIME_AT);
    memcpy(up, o, sizeof up);
    for (int i = 0; g32(up + OBJ_OUTER); i++) if (i > 5 || !block(g32(up + OBJ_OUTER), up, sizeof up)) return FAILED;
    if (!ue_name_now(up + OBJ_NAME, name)) return FAILED; /* it tells of a load that nobody saw */
    if (ue_same(name, "Entry")) return MENU;
    char start[8];
    snprintf(start, sizeof start, "%s", name);
    if (ue_same(start, "Minerva")) return OTHER;
    start[3] = 0;
    if (ue_same(start, "DLC")) return OTHER;
    for (size_t i = 0; i < sizeof trials / sizeof *trials; i++) if (ue_same(name, trials[i])) return OTHER;
    return PLAYED;
}
static const struct { int (*look)(void); int step, topic; const char *why; } part[] = {
    { goals, GOALS_S, GOALS, "the goals could not be read" },
    { place, PLACE_S, PLACE, "the map could not be read" },
    { weapons, WEAPONS_S, WEAPONS, "the weapons could not be read" },
    { genes, GENES_S, GENES, "the plasmids and tonics could not be read" },
};
#define NPARTS 4
static const uint8_t turns[] = { 0, 1, 2, 3, 2, 1, 2 }; /* shots are fired more often than goals change */
static int fails, blips, stopped, turn, part_fails[NPARTS], part_off[NPARTS];
static uint32_t off_at[NPARTS], failing[NPARTS]; /* since when */
static int away;                            /* there was a player, and now there is none, since gone_at */
static uint32_t gone_at, met, met_at, world;
static float clock_was;
static char played[64];                     /* the level of this session */
static int lost;                            /* looks in a row that did not find the level */

static void stop(const char *why) {
    stopped = 1;
    plat_log("stopped reading: %s", why);
    for (int i = VITALS; i < NTOPICS; i++) forget(i);
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps();
    status("stopped");
}
static void nobody(const char *now) {
    for (int i = VITALS; i < NTOPICS; i++) forget(i);
    pawn = 0, away = 0;
    status(now);
}
static void nobody_there(uint32_t now) { /* the menu, or a loading screen: then what is on the page stays for a while */
    if (pawn && !away) away = 1, gone_at = now, status("loading");
    if (!pawn || now - gone_at > GONE_MS) nobody("menu");
}
/* Another player, or the same one after a load. A new session, so that nothing of the last one stays on the page. */
static void someone(uint32_t p) {
    for (int i = VITALS; i < NTOPICS; i++) forget(i);
    for (int i = GOALS_S; i <= GENES_S; i++) step[i] = 0;
    session_new();
    steps();
    pawn = p, away = turn = again = 0;
    forget_texts();
    memset(part_fails, 0, sizeof part_fails), memset(part_off, 0, sizeof part_off);
}

static void tick(void) {
    static const int mine[] = { ACTOR, PAWN, SPAWN, PLAYER };
    uint32_t p, now = plat_ms(), cls;
    if (!find_player(&p)) {
        if (++fails >= 3 && plat_alive()) stop("the game's memory could not be read");
        return;
    }
    fails = 0;
    if (ue_bad(CONTROL)) {
        step_to(LAYOUT, 2, "the game keeps its values elsewhere than expected; see the log");
        stop("the game keeps its values elsewhere than expected");
        return;
    }
    if (p < 0x10000) { met = 0; ue_forget(), ue_check(100); nobody_there(now); return; }
    if (p != met) { ue_forget(), met = p, met_at = now, blips = 0; return; } /* a new player is left alone for a moment */
    if (now - met_at < TICK_MS) return;
    /* While a level goes away the pointer may show at anything. That is no reason to stop for good, only to wait */
    if (!mem_u32(p + OBJ_CLASS, &cls) || !ue_from(PLAYER, cls) || !mem_read(p, me, sizeof me)) {
        if (++blips == 3) odd("the player, for now", p);
        if (blips >= 3) ue_forget(), nobody_there(now);
        return;
    }
    blips = 0;
    int good = 0, bad = 0;
    for (int i = 0; i < 4; i++) good += ue_is(mine[i], cls), bad |= ue_bad(mine[i]); /* asks for all of them */
    if (good < 4) {
        if (bad) {
            step_to(LAYOUT, 2, "the game keeps its values elsewhere than expected; see the log");
            stop("the game keeps its values elsewhere than expected");
        } else ue_check(100);
        return;
    }
    char level[64];
    int here = where(level);
    if (here == WAIT) { ue_check(100); return; }
    if (here == FAILED) {
        ue_forget(); /* after a load that nobody saw another class may be where the level's was */
        if (ue_bad(LEVELINFO)) {
            step_to(LAYOUT, 2, "the game keeps its values elsewhere than expected; see the log");
            stop("the game keeps its values elsewhere than expected");
        } else if (++lost == 6) odd("the level", g32(me + LEVEL_AT));
        if (lost >= 6) nobody_there(now); /* without its name it might be an add-on, so nothing is told */
        return;
    }
    lost = 0;
    step_to(LAYOUT, 1, NULL);
    if (strcmp(level_name, level)) plat_log("level: %s%s", level, here == MENU ? ", the menu" : here == OTHER ? ", not the main story" : ""), strcpy(level_name, level);
    if (here != PLAYED) { nobody(here == MENU ? "menu" : "other"); return; }
    float time;
    memcpy(&time, &level_time, 4);
    /* after a loading screen the player may be at the same place as before; a clock that goes back tells of one that nobody saw */
    if (p != pawn || away || g32(me + LEVEL_AT) != world || strcmp(level, played) || time < clock_was - 1.f) {
        ue_forget();
        if (!ue_from(PLAYER, cls)) return;
        someone(p);
        world = g32(me + LEVEL_AT), strcpy(played, level);
        plat_log("player: found");
    }
    clock_was = time;
    status("playing"), step_to(PLAYER_S, 1, NULL);
    vitals();
    if (ue_check(80)) return; /* new classes first: the parts wait for them */
    if (!again) turn++;
    int k = turns[(turn - 1) % sizeof turns];
    if (part_off[k] && !again) {
        if (now - off_at[k] < RETRY_MS) return;
        off_at[k] = now, ue_forget(); /* what it knew may be wrong */
    }
    ue_cost = 0;
    int r = part[k].look();
    again = r == WAIT && (full() || ue_asked()) && again < 60 ? again + 1 : 0;
    if (r == SHOW) part_fails[k] = part_off[k] = 0, step_to(part[k].step, 1, NULL);
    if (r != FAILED) return;
    /* a level that goes away in the middle of a look is no failure */
    if (part_off[k] || !find_player(&p) || p != pawn) return;
    if (!part_fails[k]++) failing[k] = now;
    if (part_fails[k] < 3 || now - failing[k] < PATIENCE_MS) return;
    part_off[k] = 1, off_at[k] = now, forget(part[k].topic), step_to(part[k].step, 2, part[k].why);
    if (part[k].topic == WEAPONS) forget(KITS); /* they are counted there */
}

/* ------------------------------------------------------------------ finding the game */
static void new_session(void) {
    for (int i = VITALS; i < NTOPICS; i++) forget(i);
    session_new();
    pawn = met = world = 0, fails = stopped = away = lost = 0, level_name[0] = 0;
    steps_clear();
    Buf b = begin();
    put(&b, "\"exporter\":\"" EXPORTER "\"");
    set(HELLO, &b);
}

void helper_read(const char *game_dir, const char *own_dir, int again) {
    (void)game_dir, (void)own_dir, (void)again;
    uint32_t pid = 0, seen = 0, look = plat_ms(), next = look;
    int live = 0, tries = 0, was = 0;
    new_session();
    if (link_token_missing()) plat_log("link: DroidDeck gave no token; is the companion turned on for this game?");
    while (!plat_quit()) {
        int link = link_poll();
        uint32_t now = plat_ms();
        if (!link) { /* nobody is looking: the game is left alone */
            was = 0;
            plat_sleep(250);
            continue;
        }
        if (!was) slow_from_now(), ue_forget(), forget_texts(); /* a load may have gone by unseen */
        was = 1;
        if (link == 2) flush(1); /* first what is known: a look may take a while */
        if (live && !plat_alive()) plat_log("game: closed"), plat_close(), live = 0, pid = 0, new_session();
        if (!live && (int32_t)(now - look) >= 0) {
            look = now + 1000;
            uint32_t p = plat_find(EXE_NAME);
            if (p != pid) {
                if (pid) new_session();
                pid = p, seen = now, tries = 0;
                if (p) plat_log("game: it is running");
            }
            uint32_t stamp, size;
            if (!pid) status("starting");
            else if (step[ATTACHED] == 2) status("stopped");
            else if (step[BUILD] == 2) status("unsupported");
            else if (now - seen < SETTLE_MS) status("starting");
            else if (!(base = (uint32_t)plat_module(pid, EXE_NAME)) || !plat_open(pid)) {
                if (++tries >= 3) step_to(ATTACHED, 2, "the game could not be opened for reading");
            } else if (!mem_program(base, &stamp, &size)) {
                plat_close();
                if (++tries >= 3) step_to(ATTACHED, 2, "the game's memory could not be read");
            } else {
                step_to(ATTACHED, 1, NULL);
                if (stamp == EXE_STAMP && size == EXE_SIZE) {
                    step_to(BUILD, 1, NULL), live = 1, next = now, ue_setup(base);
                    Buf b = begin();
                    put(&b, "\"exporter\":\"" EXPORTER "\",\"game\":\"" BUILD_NAME "\"");
                    set(HELLO, &b);
                } else step_to(BUILD, 2, "this version of the game is not known"), plat_close();
            }
        }
        if (live && !stopped && (int32_t)(now - next) >= 0) {
            next = now + TICK_MS;
            tick();
            const char *why = stopped ? NULL : too_slow_look();
            if (why) stop(why);
        }
        if (rate_look(10000)) steps();
        flush(0);
        plat_sleep(50);
    }
    plat_close();
}
