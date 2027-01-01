/* Reads Dishonored from outside and tells the page what it read. It only ever reads. Every round starts from the one
 * pointer to the player, so nothing is followed that a loading screen may have thrown away. addr.h says where things are,
 * ue.c compares that with the game's own list of fields before it is used. */
#include "addr.h"
#include "ue.h"
#include <stdio.h>
#include <string.h>

#define EXPORTER "0.1.0"
#ifndef SETTLE_MS
#define SETTLE_MS 10000u  /* the game's start is left alone */
#endif
#ifndef TICK_MS
#define TICK_MS 500u      /* each time the health and mana, and one of the four other parts */
#endif
#ifndef GONE_MS
#define GONE_MS 30000u    /* nobody played for this long: the menu, or a very long loading screen */
#endif

enum { HELLO, STEPS, STATUS, MISSION_T, VITALS, POWERS_T, GEAR, CHARMS_T, COUNTS, NTOPICS };
enum { ATTACHED, BUILD, LAYOUT, PLAYER_S, MISSION_S, POWERS_S, GEAR_S, CHARMS_S };

const Helper *helper(void) {
    static const char *const watch[] = { EXE_NAME, NULL };
    static const char *const topics[] = { "hello", "steps", "status", "mission", "vitals", "powers", "gear", "charms", "counts", NULL };
    static const char *const names[] = { "attached", "build", "layout", "player", "mission", "powers", "gear", "charms", NULL };
    static const Helper h = {
        .title = "Dishonored", .version = EXPORTER, .starter = EXE_NAME, .game = EXE_NAME, .watch = watch,
        .linger_ms = 5000,
        .log = "DISHDS.log", .port = 27493,
        .topics = topics, .steps = names, .steps_topic = STEPS, .calls = 120, .bytes = 500000, .top = TOP_32,
    };
    return &h;
}

static uint32_t base, pawn;
static uint32_t player_no;                  /* counts up with each player: what was remembered of the last one is over */
static uint8_t me[PLAYER_N];                /* the player, copied once a round */
static const char *stage;
static char map_name[64];                    /* the map that is played, "" when unknown */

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
/* an object of this class. SHOW: `out` holds its first n bytes */
static int object(int cls, uint32_t obj, uint8_t *out, uint32_t n) {
    if (!block(obj, out, n)) return FAILED;
    if (ue_is(cls, g32(out + OBJ_CLASS))) return SHOW;
    return ue_from(cls, g32(out + OBJ_CLASS)) && !ue_bad(cls) ? WAIT : FAILED;
}
#define NEED(call) do { int r_ = (call); if (r_ != SHOW) return r_; } while (0)

/* a comma list of texts under construction */
static void field_text(Buf *b, const char *key, const char *s) {
    if (s[0]) put(b, ",\"%s\":", key), put_text(b, s);
}

/* Things and upgrades never change, so each is read once per player */
typedef struct { uint32_t obj; uint8_t kind; char name[96], text[420], icon[48]; } Info;
static Info info[300];
static int ninfo;
/* NULL with *r saying why. At most a few new ones a round, so that a full bag does not hold up the link. */
static const Info *info_of(int cls, uint32_t obj, int *fresh, int *r) {
    uint8_t o[0xE0];
    int up = cls == UPGRADE;
    for (int i = 0; i < ninfo; i++) if (info[i].obj == obj) return &info[i];
    if (ninfo == (int)(sizeof info / sizeof *info)) ninfo = 0; /* more than can be carried at once: most of them are gone */
    if (++*fresh > 12) return *r = WAIT, NULL;
    if ((*r = object(cls, obj, o, up ? UPGRADE_ICON_AT + 12 : THING_ICON_AT + 12)) != SHOW) return NULL;
    Info *n = &info[ninfo];
    if (!ue_text(o + (up ? UPGRADE_NAME_AT : THING_NAME_AT), n->name, sizeof n->name) || !ue_text(o + (up ? UPGRADE_TEXT_AT : THING_TEXT_AT), n->text, sizeof n->text) ||
        !ue_text(o + (up ? UPGRADE_ICON_AT : THING_ICON_AT), n->icon, sizeof n->icon)) return *r = FAILED, NULL;
    n->obj = obj, n->kind = o[up ? UPGRADE_KIND_AT : THING_KIND_AT], ninfo++;
    return n;
}
static void put_info(Buf *b, const Info *n) {
    put(b, "\"name\":"), put_text(b, n->name);
    field_text(b, "text", n->text), field_text(b, "icon", n->icon);
}

/* ------------------------------------------------------------------ the parts */
static void vitals(int elixirs, uint32_t health_elixirs, uint32_t mana_elixirs) {
    static uint32_t have[2];
    static int known;
    if (elixirs) known = elixirs > 0, have[0] = health_elixirs, have[1] = mana_elixirs;
    if (elixirs < 0) return;
    int hp = (int)g32(me + HEALTH_AT), max = (int)g32(me + HEALTH_MAX_AT), mana = (int)g32(me + MANA_AT), mana_max = (int)g32(me + MANA_MAX_AT);
    Buf b = begin();
    put(&b, "\"fighting\":%s", g32(me + COMBAT_AT) & COMBAT_BIT ? "true" : "false");
    if (max > 0 && max <= 10000 && hp <= max) put(&b, ",\"health\":%d,\"maxHealth\":%d", hp < 0 ? 0 : hp, max);
    else odd("health", (uint32_t)hp);
    if (mana_max > 0 && mana_max <= 10000 && mana >= 0 && mana <= mana_max) put(&b, ",\"mana\":%d,\"maxMana\":%d", mana, mana_max);
    else if (mana_max) odd("mana", (uint32_t)mana);
    if (known) put(&b, ",\"healthElixirs\":%u,\"manaElixirs\":%u", have[0], have[1]);
    set(VITALS, &b);
}

static int counts(void) {
    static const struct { uint8_t id, most; const char *name; } which[] = {
        { 28, 0, "hostiles" }, { 30, 0, "civilians" }, { 3, 0, "alarms" }, { 4, 0, "bodies" },
        { 33, 1, "coins" }, { 34, 1, "runes" }, { 35, 1, "charms" }, { 36, 1, "shrines" }, { 37, 1, "paintings" },
    };
    uint8_t s[64 * STAT_N];
    uint32_t at;
    int n = ue_list(me + STATS_AT, 64, &at), some = 0;
    if (n < 0 || (n && !mem_read(at, s, (uint32_t)n * STAT_N))) return FAILED;
    Buf b = begin();
    for (size_t k = 0; k < sizeof which / sizeof *which; k++)
        for (int i = 0; i < n; i++) {
            const uint8_t *e = s + i * STAT_N;
            float v;
            uint32_t bits = g32(e + 4), most = g32(e + 8);
            if (e[0] != which[k].id) continue;
            memcpy(&v, &bits, 4);
            if (!(v >= 0 && v < 1e7f)) { odd(which[k].name, bits); break; }
            put(&b, "%s\"%s\":{\"n\":%u", some++ ? "," : "", which[k].name, (uint32_t)(v + .5f));
            if (which[k].most && most > 0 && most < 10000000) put(&b, ",\"of\":%u", most);
            put(&b, "}");
            break;
        }
    set(COUNTS, &b);
    return SHOW;
}

static int same(const char *a, const char *b) { /* large and small letters are the same, as for the game */
    for (; *a && *b; a++, b++) if ((*a | 0x20) != (*b | 0x20)) return 0;
    return *a == *b;
}
static int ends(const char *s, const char *with) {
    size_t n = strlen(s), k = strlen(with);
    return n >= k && same(s + n - k, with);
}
/* The painting the journal shows for this map: its name is in the engine's list of maps. "" when there is none */
static int map_picture(const char **out) {
    static char of[64], picture[80];
    uint8_t o[ENGINE_MAPS_AT + 12], maps[120 * MAP_N];
    char s[64];
    uint32_t engine, at;
    *out = "";
    if (!map_name[0]) return SHOW;
    if (strcmp(of, map_name)) {
        if (!mem_u32(base + ENGINE_AT, &engine)) return FAILED;
        int r = object(ENGINE, engine, o, sizeof o), n = r == SHOW ? ue_list(o + ENGINE_MAPS_AT, 120, &at) : 0;
        if (r == WAIT) return WAIT;
        if (r == FAILED || n < 0 || (n && !mem_read(at, maps, (uint32_t)n * MAP_N))) odd("the list of maps", engine), n = 0;
        picture[0] = 0;
        for (int i = 0; i < n; i++) {
            if (!ue_text(maps + i * MAP_N, s, sizeof s) || !same(s, map_name)) continue;
            if (ue_text(maps + i * MAP_N + 0x18, s, sizeof s) && s[0]) snprintf(picture, sizeof picture, strchr(s, '.') ? "%s" : "MissionsScreen_%s_Large", s);
            break;
        }
        if (!picture[0] && same(map_name, "L_Tower_P")) strcpy(picture, "MissionsScreen_EmpressTower_Large"); /* as its loading screen */
        strcpy(of, map_name);
    }
    *out = picture;
    return SHOW;
}

/* What the game knows of the current chapter, 0 for nothing. As the game finds it: the map that is loaded into the player's
 * world for as long as it lasts, or else the world itself, has a list of chapters, and one of them has the current name. */
static int chapter(uint32_t game_info, uint32_t *out) {
    uint8_t o[0xB0], tag[8], head[12], list[64 * CHAPTER_N];
    uint32_t w = g32(me + WORLD_AT), at, level;
    *out = 0;
    if (!mem_read(game_info + CHAPTER_AT, tag, 8) || !mem_read(w + WORLD_LEVELS_AT, head, 12)) return FAILED;
    int n = ue_list(head, 1000, &at);
    if (n < 0) return FAILED;
    if (n && mem_u32(at, &at) && at) {
        NEED(object(STREAMING, at, o, STREAMING_LEVEL_AT + 4));
        level = g32(o + STREAMING_LEVEL_AT);
        if (level && ue_from(PERSISTENT, g32(o + OBJ_CLASS))) {
            if (!mem_u32(level + LEVEL_ACTORS_AT, &at) || !mem_u32(at, &w)) return FAILED;
            NEED(object(WORLDINFO, w, o, 0x34));
        }
    }
    if (!mem_u32(w + WORLD_MAP_AT, &at)) return FAILED;
    if (!at) return SHOW;
    NEED(object(MAPINFO, at, o, MAP_CHAPTERS_AT + 4));
    if (!(at = g32(o + MAP_CHAPTERS_AT))) return SHOW;
    NEED(object(CHAPTERS, at, o, CHAPTER_LIST_AT + 12));
    if ((n = ue_list(o + CHAPTER_LIST_AT, 64, &at)) < 0 || (n && !mem_read(at, list, (uint32_t)n * CHAPTER_N))) return FAILED;
    for (int i = 0; i < n; i++) if (!memcmp(list + i * CHAPTER_N, tag, 8)) { *out = g32(list + i * CHAPTER_N + 8); break; }
    return SHOW;
}
/* The journal keeps what is over only in the chapters it belongs to; without a list, in all of them. */
static int over_here(const uint8_t *goal, uint32_t now) {
    uint8_t in[4 * 32];
    uint32_t at;
    int n = ue_list(goal + GOAL_CHAPTERS_AT, 32, &at);
    if (n < 0 || (n && !mem_read(at, in, 4u * (uint32_t)n))) return 0;
    for (int i = 0; i < n; i++) if (now && g32(in + 4 * i) == now) return 1;
    return !n;
}

#define GOALS_MOST 128 /* the game has about 60; those of earlier missions may still be in the list */
static int mission(void) {
    static const char *const goal_state[] = { "active", "done", "failed" }, *const task_state[] = { "active", "active", "done", "failed" };
    uint8_t o[0x700], head[12], ptrs[4 * GOALS_MOST], t[0x74];
    char s[300];
    uint32_t at, list;
    /* which mission: the player's world, its game */
    uint32_t game_info;
    NEED(object(WORLDINFO, g32(me + WORLD_AT), o, 0x34));
    if (!mem_u32(g32(me + WORLD_AT) + WORLD_GAME_AT, &game_info)) return FAILED;
    NEED(object(GAMEINFO, game_info, o, 0x34));
    if (!mem_u32(game_info + MISSION_AT, &at)) return FAILED;
    int number = (int)at;
    static char name[96], image[80];
    name[0] = image[0] = 0;
    if (number >= 0 && number < MISSIONS) {
        if (!mem_read(game_info + MISSION_NAMES_AT + 12 * at, head, 12) || !ue_text(head, name, sizeof name)) return FAILED;
        if (!mem_read(game_info + MISSION_IMAGES_AT + 12 * at, head, 12) || !ue_text(head, image, sizeof image)) return FAILED;
    }
    uint32_t here;
    int r = chapter(game_info, &here);
    if (r == WAIT) return WAIT;
    if (r == FAILED) odd("the chapter", 0); /* then finished goals that belong to some chapters only are left out */
    char title[96] = "", tag[64] = "";
    if (here) {
        if ((r = object(CHAPTERINFO, here, o, CHAPTER_TITLE_AT + 12)) == WAIT) return WAIT;
        if (r == SHOW && !ue_text(o + CHAPTER_TITLE_AT, title, sizeof title)) title[0] = 0;
    }
    if (!image[0]) {
        const char *picture;
        NEED(map_picture(&picture));
        snprintf(image, sizeof image, "%s", picture);
    }
    if (mem_read(game_info + CHAPTER_AT, head, 8)) ue_name(head, tag);
    /* what to do: the player's controller, its objectives. None while a scene plays */
    uint32_t control = g32(me + CONTROLLER_AT);
    int goals = 0, shown = 0, all = 0;
    if (control) {
        if (!block(control, o, 0x34)) return FAILED;
        if (ue_is(CONTROL, g32(o + OBJ_CLASS))) {
            if (!mem_u32(control + OBJECTIVES_AT, &at)) return FAILED;
            if (at) {
                NEED(object(GOALS, at, o, GOAL_LIST_AT + 12));
                goals = ue_list(o + GOAL_LIST_AT, GOALS_MOST, &list);
                if (goals == GOALS_MOST) list += 4 * (g32(o + GOAL_LIST_AT + 4) - GOALS_MOST); /* the newest are last */
                if (goals < 0 || (goals && !mem_read(list, ptrs, 4u * (uint32_t)goals))) return FAILED;
            }
        } else if (ue_bad(CONTROL)) return FAILED;
        else control = 0;
    }
    if (!control) return WAIT; /* the last one stays */
    static Buf keep;           /* begin() has one buffer, and nothing else is begun while this is filled */
    keep = begin();
    put(&keep, "\"goals\":[");
    for (int i = 0; i < goals; i++) {
        uint8_t g[GOAL_TASKS_AT + 12], more[4 * 40];
        if (!g32(ptrs + 4 * i)) continue;
        NEED(object(GOAL, g32(ptrs + 4 * i), g, sizeof g));
        uint32_t flags = g32(g + GOAL_OPTIONAL_AT);
        if (flags & GOAL_HIDDEN_BIT) continue;
        if (g[GOAL_STATE_AT] > 2) { odd("the state of an objective", g[GOAL_STATE_AT]); continue; }
        if (g[GOAL_STATE_AT] && !over_here(g, here)) continue;
        if (!ue_text(g + GOAL_TEXT_AT, s, sizeof s)) return FAILED;
        if (!s[0]) continue;
        put(&keep, "%s{\"text\":", shown++ ? "," : ""), put_text(&keep, s);
        put(&keep, ",\"state\":\"%s\",\"optional\":%s,\"tasks\":[", goal_state[g[GOAL_STATE_AT]], flags & GOAL_OPTIONAL_BIT ? "true" : "false");
        int tasks = ue_list(g + GOAL_TASKS_AT, 40, &list), told = 0;
        if (tasks < 0 || (tasks && !mem_read(list, more, 4u * (uint32_t)tasks))) return FAILED;
        for (int k = 0; k < tasks && all < (g[GOAL_STATE_AT] ? 60 : 120); k++, all++) { /* reading more would hold up the link. What is over leaves room for the rest */
            if (!g32(more + 4 * k)) continue;
            NEED(object(TASK, g32(more + 4 * k), t, TASK_OPTIONAL_AT + 4));
            flags = g32(t + TASK_OPTIONAL_AT);
            uint32_t st = t[TASK_STATE_AT];
            if (flags & TASK_HIDDEN_BIT) continue; /* what the game does not show yet is not told. 0, not begun, it shows like 1 */
            if (st > 3) { odd("the state of a task", st); continue; }
            if (!ue_text(t + TASK_TEXT_AT, s, sizeof s)) return FAILED;
            if (!s[0]) continue;
            put(&keep, "%s{\"text\":", told++ ? "," : ""), put_text(&keep, s);
            put(&keep, ",\"state\":\"%s\",\"optional\":%s", task_state[st], flags & TASK_OPTIONAL_BIT ? "true" : "false");
            if (!ue_text(t + TASK_STATUS_AT, s, sizeof s)) return FAILED;
            field_text(&keep, "status", s);
            put(&keep, "}");
        }
        put(&keep, "]}");
    }
    put(&keep, "]");
    field_text(&keep, "name", name), field_text(&keep, "image", image);
    if (number >= -2 && number < MISSIONS) put(&keep, ",\"number\":%d", number);
    field_text(&keep, "map", map_name), field_text(&keep, "chapter", title);
    static char logged[300];
    static int lines;
    snprintf(s, sizeof s, "number %d, map %s, chapter %s \"%s\", painting %s, %d objectives, %d shown", number, map_name, tag, title, image, goals, shown);
    if (strcmp(s, logged) && lines++ < 300) strcpy(logged, s), plat_log("mission: %s", s);
    set(MISSION_T, &keep);
    return SHOW;
}

/* The names the game itself uses for them in RPG.int, by their number in its quick-access wheel */
static const char *power_id(uint32_t kind) {
    static const char *const id[] = { NULL, NULL, "Blink", "BendTime", "WindBlast", "Possess", "DarkVision", "DevouringSwarm", "Vitality", "Celerity", "BloodThirsty", "ShadowKill" };
    return kind < sizeof id / sizeof *id ? id[kind] : NULL;
}
static int powers(void) {
    uint8_t o[0x98], ptrs[4 * 16], list[16 * PASSIVE_N];
    uint32_t at, cost;
    static uint32_t told;
    uint32_t sum = 1;
    int n = ue_list(me + ACTIVE_AT, 16, &at), some = 0;
    if (n < 0 || (n && !mem_read(at, ptrs, 4u * (uint32_t)n))) return FAILED;
    Buf b = begin();
    put(&b, "\"list\":[");
    for (int i = 0; i < n; i++) {
        uint32_t p = g32(ptrs + 4 * i);
        if (!p) continue;
        NEED(object(POWER, p, o, POWER_TWEAKS_AT + 4));
        const char *id = power_id(o[POWER_KIND_AT]);
        int level = (int)g32(o + POWER_LEVEL_AT);
        uint32_t tweaks = g32(o + POWER_TWEAKS_AT);
        sum = sum * 31 + (uint32_t)level + o[POWER_KIND_AT];
        if (!id) continue; /* the Heart and what is held in the hand are in the same list */
        if (level < -1 || level > 2) { odd(id, (uint32_t)level); continue; }
        if (level < 0) level = 0;
        put(&b, "%s{\"id\":\"%s\",\"level\":%d,\"active\":true", some++ ? "," : "", id, level);
        if (tweaks) {
            NEED(object(COST, tweaks, o, COST_RUNES_AT + 8));
            uint32_t mana = g32(o + COST_MANA_AT);
            if (mana > 0 && mana <= 1000) put(&b, ",\"mana\":%u", mana);
            cost = level < 2 ? g32(o + COST_RUNES_AT + 4 * level) : 0;
            if (cost > 0 && cost < 100) put(&b, ",\"cost\":%u", cost);
        }
        put(&b, "}");
    }
    at = g32(me + POWERS_AT);
    if (at) {
        NEED(object(PASSIVE, at, o, PASSIVE_LIST_AT + 12));
        n = ue_list(o + PASSIVE_LIST_AT, 16, &at);
        if (n < 0 || (n && !mem_read(at, list, (uint32_t)n * PASSIVE_N))) return FAILED;
        for (int i = 0; i < n; i++) {
            const uint8_t *p = list + i * PASSIVE_N;
            const char *id = power_id(p[8]);
            int level = (int)g32(p + 0x18), levels = ue_list(p + 0xC, 8, &at);
            sum = sum * 31 + (uint32_t)level + p[8];
            if (!id) continue;
            if (level < -1 || level > 2) { odd(id, (uint32_t)level); continue; }
            if (level < 0) level = 0;
            put(&b, "%s{\"id\":\"%s\",\"level\":%d,\"active\":false", some++ ? "," : "", id, level);
            if (levels > level + 1) {
                if (!mem_u32(at + PASSIVE_LEVEL_N * (uint32_t)(level + 1), &cost)) return FAILED;
                if (cost > 0 && cost < 100) put(&b, ",\"cost\":%u", cost);
            }
            put(&b, "}");
        }
    }
    put(&b, "]");
    if (told != sum) told = sum, plat_log("powers: %.*s", (int)(b.n < 700 ? b.n : 700), b.p);
    set(POWERS_T, &b);
    return SHOW;
}

static int tweaks_of(uint8_t *out, uint32_t n) { return object(CORVO, g32(me + TWEAKS_AT), out, n); }

static int gear(void) {
    static const char *const ammo_id[] = { "bullet", "explosiveBullet", "bolt", "sleepDart", "incendiaryBolt", "springrazor", "grenade", "stickyGrenade", "explosiveBolt", "arcMine", "chokedust", "stunMine" };
    /* what the journal files it under. Notes, books, maps and recordings are many, and only to read */
    static const char *const kind[] = { NULL, "mission", NULL, "resource", "gadget", NULL, "blueprint" };
    uint8_t bag[BAG_ELIXIRS_AT + 8], corvo[0x208], ammo[16 * AMMO_N], carried[200 * CARRIED_N], ptrs[4 * 64], keys[48 * KEY_N], ring[KEYS_LIST_AT + 12];
    uint32_t at, coins = 0, runes = 0, met_money = 0, met_rune = 0;
    int fresh = 0, wait = 0, r = SHOW, some = 0;
    NEED(tweaks_of(corvo, sizeof corvo));
    NEED(object(BAG, g32(me + INVENTORY_AT), bag, sizeof bag));
    uint32_t money = g32(corvo + CORVO_MONEY_AT), rune = g32(corvo + CORVO_RUNE_AT);
    int n = ue_list(bag + BAG_AMMO_AT, 16, &at);
    if (n < 0 || (n && !mem_read(at, ammo, (uint32_t)n * AMMO_N))) return FAILED;
    static Buf b;
    b = begin();
    put(&b, "\"ammo\":[");
    for (int i = 0; i < n && i < (int)(sizeof ammo_id / sizeof *ammo_id); i++) {
        int have = (int)g32(ammo + i * AMMO_N), most = (int)g32(ammo + i * AMMO_N + 4);
        if (have < 0 || have > 9999 || most < 0 || most > 9999) { odd(ammo_id[i], (uint32_t)have); continue; }
        if (!have && !most) continue;
        put(&b, "%s{\"id\":\"%s\",\"n\":%d", some++ ? "," : "", ammo_id[i], have);
        if (most) put(&b, ",\"of\":%d", most);
        put(&b, "}");
    }
    n = ue_list(bag + BAG_THINGS_AT, 200, &at);
    if (n < 0 || (n && !mem_read(at, carried, (uint32_t)n * CARRIED_N))) return FAILED;
    put(&b, "],\"things\":["), some = 0;
    for (int i = 0; i < n; i++) {
        const uint8_t *c = carried + i * CARRIED_N;
        uint32_t obj = g32(c), many = g32(c + 4);
        if (!obj) continue;
        if (many > 10000000) { odd("how many of a thing", many); continue; }
        if (obj == money) { coins = many, met_money = 1; continue; }
        if (obj == rune) { runes = many, met_rune = 1; continue; }
        if (g32(c + 8) & 1 || !many) continue;
        const Info *t = info_of(THING, obj, &fresh, &r);
        if (!t) { if (r == WAIT) { wait = 1; continue; } return FAILED; }
        if (t->kind >= sizeof kind / sizeof *kind || !kind[t->kind] || !t->name[0]) continue;
        put(&b, "%s{\"kind\":\"%s\",\"n\":%u,", some++ ? "," : "", kind[t->kind], many), put_info(&b, t), put(&b, "}");
    }
    n = ue_list(me + UPGRADES_AT, 64, &at);
    if (n < 0 || (n && !mem_read(at, ptrs, 4u * (uint32_t)n))) return FAILED;
    put(&b, "],\"upgrades\":["), some = 0;
    for (int i = 0; i < n; i++) {
        if (!g32(ptrs + 4 * i)) continue;
        const Info *t = info_of(UPGRADE, g32(ptrs + 4 * i), &fresh, &r);
        if (!t) { if (r == WAIT) { wait = 1; continue; } return FAILED; }
        if (!t->name[0]) continue;
        put(&b, "%s{", some++ ? "," : ""), put_info(&b, t), put(&b, "}");
    }
    put(&b, "],\"keys\":["), some = 0;
    if (g32(me + KEYRING_AT)) {
        NEED(object(KEYS, g32(me + KEYRING_AT), ring, sizeof ring));
        n = ue_list(ring + KEYS_LIST_AT, 48, &at);
        if (n < 0 || (n && !mem_read(at, keys, (uint32_t)n * KEY_N))) return FAILED;
        for (int i = 0; i < n; i++) {
            char s[96], says[420] = "";
            uint8_t key[KEY_TEXT_AT + 12];
            if (!ue_text(keys + i * KEY_N + 0x10, s, sizeof s) || (!s[0] && !ue_text(keys + i * KEY_N, s, sizeof s))) return FAILED;
            if (!s[0]) continue;
            at = g32(keys + i * KEY_N + 0xC);
            r = at ? object(KEY, at, key, sizeof key) : FAILED;
            if (r == WAIT) { wait = 1; continue; }
            if (r == SHOW && !ue_text(key + KEY_TEXT_AT, says, sizeof says)) says[0] = 0; /* its name is worth showing without */
            put(&b, "%s{\"name\":", some++ ? "," : ""), put_text(&b, s), field_text(&b, "text", says), put(&b, "}");
        }
    }
    put(&b, "]");
    int cut = (int)g32(bag + BAG_THINGS_AT + 4) > 200; /* then "not met" does not mean "none" */
    if (money && (met_money || !cut)) put(&b, ",\"coins\":%u", coins);
    if (rune && (met_rune || !cut)) put(&b, ",\"runes\":%u", runes);
    if (wait) return WAIT;
    static int logged;
    if (!logged++) plat_log("gear: %.*s", (int)(b.n < 700 ? b.n : 700), b.p);
    set(GEAR, &b);
    uint32_t he = g32(bag + BAG_ELIXIRS_AT), ma = g32(bag + BAG_ELIXIRS_AT + 4);
    if (he < 1000 && ma < 1000) vitals(1, he, ma);
    else odd("elixirs", he), vitals(-1, 0, 0);
    return SHOW;
}

static int charms(void) {
    uint8_t corvo[CORVO_CHARMS_AT + 4], own[80 * OWN_CHARM_N], list[CHARMLIST_SPECIAL_AT + 12], c[CHARM_N], l[CHARM_LEVEL_N];
    static struct { uint32_t which; uint8_t level; char name[80], text[260]; } said[80];
    static uint32_t said_for;
    static int nsaid;
    uint32_t at, first[2];
    int most[2], fresh = 0, slots = 0;
    NEED(tweaks_of(corvo, sizeof corvo));
    NEED(object(CHARMLIST, g32(corvo + CORVO_CHARMS_AT), list, sizeof list));
    most[0] = ue_list(list + CHARMLIST_USUAL_AT, 200, &first[0]), most[1] = ue_list(list + CHARMLIST_SPECIAL_AT, 200, &first[1]);
    int n = ue_list(me + CHARMS_AT, 80, &at);
    if (n < 0 || most[0] < 0 || most[1] < 0 || (n && !mem_read(at, own, (uint32_t)n * OWN_CHARM_N))) return FAILED;
    if (said_for != player_no) said_for = player_no, nsaid = 0;
    Buf b = begin();
    put(&b, "\"own\":[");
    for (int i = 0, some = 0; i < n; i++) {
        uint32_t level = own[i * OWN_CHARM_N], which = g32(own + i * OWN_CHARM_N + 4), special = which >= SPECIAL_CHARM, k = which - (special ? SPECIAL_CHARM : 0);
        int s = 0, slot = -1;
        for (int j = 0; j < 10; j++) if (g32(me + CHARM_SLOTS_AT + 4 * j) == (uint32_t)i) slot = j;
        while (s < nsaid && (said[s].which != which || said[s].level != level)) s++;
        if (s == nsaid) {
            uint32_t levels;
            if (k >= (uint32_t)most[special]) { odd("a bone charm", which); continue; }
            if (++fresh > 10 || nsaid == (int)(sizeof said / sizeof *said)) return WAIT;
            if (!mem_read(first[special] + k * CHARM_N, c, sizeof c)) return FAILED;
            int nl = ue_list(c + 8, 8, &levels);
            if (nl < 0) return FAILED;
            if (level >= (uint32_t)nl) { odd("the level of a bone charm", level); continue; }
            if (!mem_read(levels + level * CHARM_LEVEL_N, l, sizeof l) || !ue_text(l, said[s].name, sizeof said[s].name) || !ue_text(l + 0xC, said[s].text, sizeof said[s].text)) return FAILED;
            said[s].which = which, said[s].level = (uint8_t)level, nsaid++;
        }
        if (!said[s].name[0]) continue;
        put(&b, "%s{\"name\":", some++ ? "," : ""), put_text(&b, said[s].name), field_text(&b, "text", said[s].text);
        put(&b, ",\"worn\":%s}", slot >= 0 ? "true" : "false");
        slots += slot >= 0;
    }
    put(&b, "]");
    static uint32_t told = ~0u;
    if (told != (uint32_t)(n * 16 + slots)) told = (uint32_t)(n * 16 + slots), plat_log("charms: %d owned, %d worn, slots %d %d %d %d %d %d", n, slots, (int)g32(me + CHARM_SLOTS_AT),
        (int)g32(me + CHARM_SLOTS_AT + 4), (int)g32(me + CHARM_SLOTS_AT + 8), (int)g32(me + CHARM_SLOTS_AT + 12), (int)g32(me + CHARM_SLOTS_AT + 16), (int)g32(me + CHARM_SLOTS_AT + 20));
    set(CHARMS_T, &b);
    return SHOW;
}

/* ------------------------------------------------------------------ one look at the game */
/* Which map is played. Corvo stands in the main menu too, so his being there is not enough. The campaign is one world into
 * which the game loads a map at a time, the menu being one of them; it looks here for the name itself. A world without
 * such a map has the name of the file it came from. */
enum { PLAYED = WAIT + 1, MENU, LOADING };
static int place(char name[64]) {
    uint8_t o[0x44], head[12], tag[8] = { 0 };
    uint32_t w = g32(me + WORLD_AT), at;
    name[0] = 0;
    NEED(object(WORLDINFO, w, o, 0x34));
    if (!mem_read(w + WORLD_LEVELS_AT, head, 12)) return FAILED;
    int n = ue_list(head, 1000, &at), level = 1, found = 0;
    if (n < 0) return FAILED;
    if (n && mem_u32(at, &at) && at) {
        NEED(object(STREAMING, at, o, STREAMING_LEVEL_AT + 4));
        if (ue_from(PERSISTENT, g32(o + OBJ_CLASS))) found = 1, memcpy(tag, o + STREAMING_NAME_AT, 8), level = g32(o + STREAMING_LEVEL_AT) != 0;
    }
    if (!found) for (int i = 0; w && i < 5; i++) {
        if (!block(w, o, 0x34)) return FAILED;
        memcpy(tag, o + OBJ_NAME, 8), w = g32(o + OBJ_OUTER);
    }
    if (!ue_name(tag, name)) return FAILED;
    if (ends(name, "MainMenu") || ends(name, "GameFull_P")) return MENU; /* the second: the campaign's world while it is still empty */
    return level ? PLAYED : LOADING;
}
static const struct { int (*look)(void); int step, topic; const char *why; } part[] = {
    { mission, MISSION_S, MISSION_T, "the mission could not be read" },
    { powers, POWERS_S, POWERS_T, "the powers could not be read" },
    { gear, GEAR_S, GEAR, "what is carried could not be read" },
    { charms, CHARMS_S, CHARMS_T, "the bone charms could not be read" },
};
#define NPARTS 4
static int fails, blips, stopped, turn, count_fails, part_fails[NPARTS], part_off[NPARTS];
static int away;                            /* there was a player, and now there is none, since gone_at */
static uint32_t gone_at, met, met_at, world;
static char played[64];                      /* the map of this session */
static int lost;                            /* looks in a row that did not find the map */

static void stop(const char *why) {
    stopped = 1;
    plat_log("stopped reading: %s", why);
    for (int i = MISSION_T; i < NTOPICS; i++) forget(i);
    snprintf(why_stopped, sizeof why_stopped, "%s", why);
    steps();
    status("stopped");
}
static void nobody(const char *now) {
    for (int i = MISSION_T; i < NTOPICS; i++) forget(i);
    pawn = 0, away = 0;
    status(now);
}
static void nobody_there(uint32_t now) { /* the menu, or a loading screen: then what is on the page stays for a while */
    if (pawn && !away) away = 1, gone_at = now, status("loading");
    if (!pawn || now - gone_at > GONE_MS) nobody("menu");
}
/* Texts are remembered by where they are, and after a load something else may be there */
static void forget_texts(void) { player_no++, ninfo = 0; }
/* Another player, or the same one after a load. A new session, so that nothing of the last one stays on the page. */
static void someone(uint32_t p) {
    for (int i = MISSION_T; i < NTOPICS; i++) forget(i);
    for (int i = MISSION_S; i <= CHARMS_S; i++) step[i] = 0;
    session_new();
    steps();
    pawn = p, away = turn = count_fails = 0;
    forget_texts();
    memset(part_fails, 0, sizeof part_fails), memset(part_off, 0, sizeof part_off);
    vitals(-1, 0, 0);
}

static void tick(void) {
    uint32_t p, now = plat_ms(), cls;
    if (!mem_u32(base + PLAYER_AT, &p)) {
        if (++fails >= 3 && plat_alive()) stop("the game's memory could not be read");
        return;
    }
    fails = 0;
    if (p < 0x10000) { met = 0; nobody_there(now); return; }
    if (p != met) { met = p, met_at = now, blips = 0; return; } /* a new player is left alone for a moment */
    if (now - met_at < TICK_MS) return;
    /* While a level goes away the pointer may show at anything. That is no reason to stop for good, only to wait */
    if (!mem_u32(p + OBJ_CLASS, &cls) || !ue_from(PLAYER, cls) || !mem_read(p, me, sizeof me)) {
        if (++blips == 3) odd("the player, for now", p);
        if (blips >= 3) ue_forget(), nobody_there(now);
        return;
    }
    blips = 0;
    if (ue_is(PLAYER, cls) + ue_is(DPAWN, cls) + ue_is(PAWN, cls) + ue_is(ACTOR, cls) < 4) { /* a sum asks for all of them */
        if (ue_bad(PLAYER) || ue_bad(DPAWN) || ue_bad(PAWN) || ue_bad(ACTOR)) {
            step_to(LAYOUT, 2, "the game keeps its values elsewhere than expected; see the log");
            stop("the game keeps its values elsewhere than expected");
        } else ue_check(100);
        return;
    }
    step_to(LAYOUT, 1, NULL);
    char map[64];
    int here = place(map);
    if (here == WAIT) { ue_check(100); return; }
    if (here == FAILED) { /* a map that goes away, or a layout that is not as expected: then it is played, on a map without a name */
        if (++lost < 6) return;
        if (lost == 6) odd("the map", g32(me + WORLD_AT));
        map[0] = 0;
    } else lost = 0;
    if (strcmp(map_name, map)) plat_log("map: %s%s", map[0] ? map : "unknown", here == MENU ? ", the menu" : here == LOADING ? ", being loaded" : ""), strcpy(map_name, map);
    if (here == MENU) { nobody("menu"); return; }
    if (here == LOADING) { nobody_there(now); return; }
    if (p != pawn || away || g32(me + WORLD_AT) != world || strcmp(map, played)) { /* after a loading screen it may be at the same place as before */
        char name[64];
        ue_forget();
        if (!ue_from(PLAYER, cls) || !ue_class_name(cls, name)) return;
        if (strcmp(name, "DishonoredPlayerPawn")) { /* Daud's two campaigns have a player of their own */
            if (strcmp(stage, "other")) plat_log("player: a %s, not Corvo", name), nobody("other");
            return;
        }
        someone(p);
        world = g32(me + WORLD_AT), strcpy(played, map);
        plat_log("player: Corvo is there");
    }
    status("playing"), step_to(PLAYER_S, 1, NULL);
    vitals(0, 0, 0);
    if (ue_check(80)) return; /* new classes first: the parts wait for them */
    int k = turn++ % NPARTS;
    if (k == 3 && count_fails < 3) {
        if (counts() == SHOW) count_fails = 0;
        else if (++count_fails == 3) { /* nothing is known of them any more */
            Buf b = begin();
            set(COUNTS, &b);
            odd("the counts of the mission", 0);
        }
    }
    if (part_off[k]) return;
    int r = part[k].look();
    if (r == SHOW) part_fails[k] = 0, step_to(part[k].step, 1, NULL);
    if (r != FAILED) return;
    /* a level that goes away in the middle of a look is no failure */
    if (!mem_u32(base + PLAYER_AT, &p) || p != pawn || ++part_fails[k] < 3) return;
    part_off[k] = 1, forget(part[k].topic), step_to(part[k].step, 2, part[k].why);
    if (part[k].topic == GEAR) vitals(-1, 0, 0); /* the elixirs are counted there */
}

/* ------------------------------------------------------------------ finding the game */
static void new_session(void) {
    for (int i = MISSION_T; i < NTOPICS; i++) forget(i);
    session_new();
    pawn = met = world = 0, fails = stopped = away = lost = 0, map_name[0] = 0;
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
        if (!was) slow_from_now(), forget_texts(); /* a load may have gone by unseen */
        was = 1;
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
        flush(link == 2);
        plat_sleep(50);
    }
    plat_close();
}
