#include "reader.h"

#include <math.h>
#include <stdarg.h>
#include <stdio.h>
#include <string.h>

const char *const topic_names[TOPICS] = {"run", "build", "offer", "pool", "items", "chests"};

static struct il2cpp il;
static const char *missing;

// ---- text

void put(struct text *t, const char *format, ...) {
    if (t->full) return;
    va_list args;
    va_start(args, format);
    int n = vsnprintf(t->s + t->n, TEXT_MAX - t->n, format, args);
    va_end(args);
    if (n < 0 || (size_t)n >= TEXT_MAX - t->n) t->full = 1;
    else t->n += (size_t)n;
}

// A game string as JSON text without the quotes. Broken surrogate pairs become "?".
static void put_string(struct text *t, void *string) {
    int32_t length = il.string_length(string);
    const uint16_t *s = il.string_chars(string);
    if (length > 64) length = 64;
    for (int32_t i = 0; i < length; i++) {
        uint32_t c = s[i];
        if (c >= 0xD800 && c < 0xDC00 && i + 1 < length && s[i + 1] >= 0xDC00 && s[i + 1] < 0xE000) c = 0x10000 + ((c - 0xD800) << 10) + (s[++i] - 0xDC00);
        else if (c >= 0xD800 && c < 0xE000) c = '?';
        if (c == '"' || c == '\\') put(t, "\\%c", (int)c);
        else if (c < 0x20) put(t, "\\u%04x", (unsigned)c);
        else if (c < 0x80) put(t, "%c", (int)c);
        else if (c < 0x800) put(t, "%c%c", (int)(0xC0 | c >> 6), (int)(0x80 | (c & 0x3F)));
        else if (c < 0x10000) put(t, "%c%c%c", (int)(0xE0 | c >> 12), (int)(0x80 | (c >> 6 & 0x3F)), (int)(0x80 | (c & 0x3F)));
        else put(t, "%c%c%c%c", (int)(0xF0 | c >> 18), (int)(0x80 | (c >> 12 & 0x3F)), (int)(0x80 | (c >> 6 & 0x3F)), (int)(0x80 | (c & 0x3F)));
    }
}

// ---- values that look wrong

#define NONE INT32_MIN // a number that is not there: never sent, and nothing wrong with it
#define ODD_MAX 32
static const char *odd[ODD_MAX];
static int odd_count, odd_told;

// Names are compared as pointers: each place in the code has its own text.
static void reject(const char *what) {
    for (int i = 0; i < odd_count; i++)
        if (odd[i] == what) return;
    if (odd_count < ODD_MAX) odd[odd_count++] = what;
}
const char *reader_rejected(void) { return odd_told < odd_count ? odd[odd_told++] : NULL; }

static int in(int32_t value, int32_t low, int32_t high) { return value >= low && value <= high; }
// Within its range, or noted for the log and left out.
static int sane(const char *what, int32_t value, int32_t low, int32_t high) {
    if (in(value, low, high)) return 1;
    if (value != NONE) reject(what);
    return 0;
}

// ---- objects
// Each place in the code that names a field looks its position up once and keeps it. A field sits at the same
// position in every subclass, so one lookup is enough. A null object gives null or NONE, never a crash.

struct slot {
    size_t at;
    int state; // 0 not looked up, 1 found, 2 not in this version
};

static char *member(void *object, const char *name, struct slot *slot) {
    if (!object) return NULL;
    if (!slot->state) {
        void *field = il.class_get_field_from_name(il.object_get_class(object), name);
        slot->state = field ? 1 : 2;
        if (field) slot->at = il.field_get_offset(field);
    }
    if (slot->state == 2) {
        missing = name;
        return NULL;
    }
    return (char *)object + slot->at;
}

#define MEMBER(object, name)                 \
    ({                                       \
        static struct slot slot_;            \
        member((object), (name), &slot_);    \
    })
#define PTR(object, name)                    \
    ({                                       \
        char *m_ = MEMBER(object, name);     \
        m_ ? *(void **)m_ : NULL;            \
    })
#define INT(object, name)                    \
    ({                                       \
        char *m_ = MEMBER(object, name);     \
        m_ ? *(int32_t *)m_ : NONE;          \
    })
#define FLOAT(object, name)                  \
    ({                                       \
        char *m_ = MEMBER(object, name);     \
        m_ ? *(float *)m_ : -1.0f;           \
    })
#define BOOL(object, name)                   \
    ({                                       \
        char *m_ = MEMBER(object, name);     \
        m_ ? *(uint8_t *)m_ != 0 : 0;        \
    })
#define AUTO(name) "<" name ">k__BackingField"

// C# arrays: length at 0x18, first element at 0x20.
static int32_t array_length(void *array) { return array ? *(int32_t *)((char *)array + 0x18) : 0; }
static char *array_data(void *array) { return (char *)array + 0x20; }

struct list {
    char *data; // whole numbers, objects or small structs, one after the other
    int count;
};
static struct list list_of(void *list) {
    void *items = PTR(list, "_items");
    int count = INT(list, "_size");
    if (!items || count < 0 || count > array_length(items)) count = 0;
    return (struct list){count ? array_data(items) : NULL, count};
}
static void *object_at(struct list l, int i) { return ((void **)l.data)[i]; }
static int32_t int_at(struct list l, int i) { return ((int32_t *)l.data)[i]; }

// Dictionary entries are {int hash, int next, key, value}. A hash below 0 marks a free one.
struct table {
    char *entries;
    int count;
};
static struct table table_of(void *dictionary) {
    void *entries = PTR(dictionary, "_entries");
    int count = INT(dictionary, "_count");
    if (!entries || count < 0 || count > array_length(entries)) count = 0;
    return (struct table){count ? array_data(entries) : NULL, count};
}
#define ENTRY 24 // hash, next, int key, 4 unused, object value
static int32_t entry_hash(char *entry) { return *(int32_t *)entry; }
static int32_t entry_key(char *entry) { return *(int32_t *)(entry + 8); }
static void *entry_object(char *entry) { return *(void **)(entry + 16); }

// ---- the game

static void *image_of(const char *wanted) {
    size_t count = 0, length = strlen(wanted);
    void **assemblies = il.domain_get_assemblies(il.domain_get(), &count);
    for (size_t i = 0; assemblies && i < count; i++) {
        void *image = il.assembly_get_image(assemblies[i]);
        const char *name = image ? il.image_get_name(image) : NULL;
        if (name && !strncmp(name, wanted, length) && (!name[length] || !strcmp(name + length, ".dll"))) return image;
    }
    return NULL;
}

// Static fields of a class. The class is looked up once; its fields each once, like those of objects.
struct holder {
    const char *space, *name;
    void *klass;
    int state;
};
static struct holder gm = {.space = "VampireSurvivors.Framework", .name = "GM"};
static struct holder factory = {.space = "VampireSurvivors.Framework", .name = "LevelUpFactory"};

static void *static_object(struct holder *h, const char *name, struct slot *slot) {
    if (!h->state) {
        void *image = image_of("VampireSurvivors.Runtime");
        if (!image) return NULL; // the engine is still loading
        h->klass = il.class_from_name(image, h->space, h->name);
        h->state = h->klass ? 1 : 2;
    }
    if (h->state == 2) {
        missing = h->name;
        return NULL;
    }
    if (!slot->state) {
        void *field = il.class_get_field_from_name(h->klass, name);
        slot->state = field ? 1 : 2;
        if (field) slot->at = il.field_get_offset(field);
    }
    if (slot->state == 2) {
        missing = name;
        return NULL;
    }
    char *statics = il.class_get_static_field_data(h->klass);
    return statics ? *(void **)(statics + slot->at) : NULL;
}
#define STATIC(holder, name)                        \
    ({                                              \
        static struct slot slot_;                   \
        static_object(&(holder), (name), &slot_);   \
    })

// Unity objects outlive their destruction as an empty shell without its native half.
static void *alive(void *object) { return object && PTR(object, "m_CachedPtr") ? object : NULL; }

static void *core(void) { return alive(STATIC(gm, "Core")); }
// Player one. In co-op the others are not followed.
static void *hero(void) {
    struct list players = list_of(PTR(core(), "_mainCharacters"));
    return players.count ? alive(object_at(players, 0)) : NULL;
}

// The save data the run counts into, chosen as the game's PlayerOptions does.
static int adventure(void *data) {
    char *selected = MEMBER(data, AUTO("SelectedAdventureType"));
    return selected && *(uint8_t *)selected;
}
static void *config(int *in_adventure) {
    void *options = PTR(core(), "_playerOptions"), *data;
    *in_adventure = 0;
    if ((data = PTR(options, "_onlineClientWithRunDataConfig"))) return data;
    if ((data = PTR(options, "_hostGameConfig"))) return data;
    data = PTR(options, "_currentAdventureSaveData");
    if (adventure(data)) {
        *in_adventure = 1;
        return data;
    }
    return PTR(options, "_mainGameConfig");
}

// What the big tables were last read for. Compared, never followed.
static void *run_now, *items_for, *chests_for;
static int32_t stage_now, chests_stage;
// Everything the level-ups of this run could offer so far. A reroll takes its cards off the game's list for a while.
#define OFFERED_MAX 4000
static int32_t offered_ids[OFFERED_MAX];
static int offered_count;
static void *offered_for;

// ---- topics

void reader_start(const struct il2cpp *functions) { il = *functions; }
const char *reader_missing(void) { return missing; }

int reader_stage(void) {
    if (!il.thread_current()) return 2; // the engine has not started on this thread yet
    missing = NULL;
    void *game = core();
    if (missing) reject("the game's main object: this version calls it something else");
    if (gm.state != 1) return 2;
    run_now = hero() ? game : NULL;
    if (!run_now) offered_for = NULL; // the next run may lie at the same place in memory
    stage_now = run_now ? INT(alive(PTR(game, "_stage")), "_stageType") : 0;
    return run_now ? 4 : 3;
}

int reader_due(enum topic topic, int turn, int has_body) {
    if (topic == ITEMS) return run_now && run_now != items_for;
    if (topic == CHESTS) return run_now && (run_now != chests_for || stage_now != chests_stage);
    if (topic == POOL) return !has_body || turn % 2 == 0;
    return 1;
}

#define WEAPON_MAX 1000000 // the game's DLC number their weapons in steps of their own
static int weapon(const char *what, int32_t id) { return sane(what, id, 0, WEAPON_MAX); }

static void put_number(struct text *out, const char *name, const char *what, int32_t value, int32_t high) {
    if (sane(what, value, 0, high)) put(out, ",\"%s\":%d", name, value);
}
static void put_quoted(struct text *out, const char *name, const char *what, void *string) {
    if (!string || !sane(what, il.string_length(string), 1, 200)) return;
    put(out, ",\"%s\":\"", name);
    put_string(out, string);
    put(out, "\"");
}
static int same(void *string, const char *text) {
    if (!string || il.string_length(string) != (int32_t)strlen(text)) return 0;
    const uint16_t *s = il.string_chars(string);
    for (; *text; text++, s++)
        if (*s != (uint8_t)*text) return 0;
    return 1;
}

// The list of StageData for a stage, one per minute; the first also holds its name.
static struct list stage_rows(int32_t type) {
    int in_adventure;
    config(&in_adventure);
    void *data = PTR(core(), "_dataManager");
    struct table tables[2] = {{0}};
    if (in_adventure) tables[0] = table_of(PTR(data, "_adventureStageData"));
    tables[1] = table_of(PTR(data, "_stageData"));
    for (int t = 0; t < 2; t++)
        for (int i = 0; i < tables[t].count && i < 5000; i++) {
            char *entry = tables[t].entries + i * ENTRY;
            if (entry_hash(entry) >= 0 && entry_key(entry) == type) return list_of(entry_object(entry));
        }
    return (struct list){0};
}

// Endless mode: the game goes through the stage's minutes again after this many. Numbers that may be unset: is it set?, number.
static void put_rounds(struct text *out, void *mods) {
    int in_adventure;
    char *limit = MEMBER(mods, AUTO("TimeLimit")), *done = MEMBER(mods, AUTO("EndCycles"));
    if (!BOOL(config(&in_adventure), AUTO("SelectedReapers")) || !limit || !*limit || !done || !*done) return;
    float seconds = *(float *)(limit + 4), cycles = *(float *)(done + 4);
    if (seconds >= 60 && seconds < 6000000 && cycles >= 0 && cycles < 100000) put(out, ",\"cycle\":%d,\"cycles\":%d", (int)seconds / 60, (int)cycles);
    else reject("run: rounds of an endless run");
}

static enum result read_run(struct text *out) {
    static struct text last; // what a run that is over ended with
    void *game = core(), *player = hero();
    if (!game || !player) {
        put(out, "\"on\":false%s", last.s);
        return READ_OK;
    }
    last.n = 0;
    last.full = 0;
    last.s[0] = 0;
    void *stage = alive(PTR(game, "_stage"));
    if (stage) {
        int32_t type = INT(stage, "_stageType");
        put_number(&last, "stage", "run: stage", type, WEAPON_MAX);
        struct list rows = stage_rows(type);
        if (rows.count) put_quoted(&last, "name", "run: name of the stage", PTR(object_at(rows, 0), AUTO("stageName")));
        put_number(&last, "minute", "run: minute", INT(stage, "_currentMinute"), 100000);
        put_rounds(&last, PTR(stage, AUTO("StageMods")));
    }
    float seconds = FLOAT(game, AUTO("SurvivedSeconds"));
    if (isfinite(seconds) && seconds >= 0 && seconds < 6000000) put(&last, ",\"time\":%d", (int)seconds);
    else if (!missing) reject("run: time");
    put_number(&last, "level", "run: level", INT(player, "_level"), 1000000);
    int in_adventure;
    void *save = config(&in_adventure);
    if (save) {
        float gold = FLOAT(save, AUTO("RunCoins"));
        if (isfinite(gold) && gold >= 0 && gold < 2e9f) put(&last, ",\"gold\":%d", (int)gold);
        else if (!missing) reject("run: gold");
        put_number(&last, "kills", "run: kills", INT(save, AUTO("RunEnemies")), 2000000000);
    }
    put(out, "\"on\":true%s", last.s);
    return READ_OK;
}

static void put_held(struct text *out, const char *name, void *manager) {
    struct list held = list_of(PTR(manager, AUTO("ActiveEquipment")));
    const char *comma = "";
    put(out, "\"%s\":[", name);
    for (int i = 0; i < held.count && i < 100; i++) {
        void *one = alive(object_at(held, i));
        if (!one) continue;
        int32_t type = INT(one, "_equipmentType"), level = INT(one, AUTO("Level"));
        if (!weapon("build: item", type) || !sane("build: level", level, 0, 100000)) continue;
        put(out, "%s[%d,%d]", comma, type, level);
        comma = ",";
    }
    put(out, "]");
}
static void put_slots(struct text *out, const char *name, const char *what, char *base, char *bonus) {
    if (base && bonus) put_number(out, name, what, *(int32_t *)base + *(int32_t *)bonus, 100);
}

static enum result read_build(struct text *out) {
    void *player = hero();
    void *weapons = PTR(player, "_weaponsManager"), *passives = PTR(player, "_accessoriesManager");
    if (!weapons || !passives) return READ_LATER;
    put_held(out, "weapons", weapons);
    put(out, ",");
    put_held(out, "passives", passives);
    put_slots(out, "weaponSlots", "build: weapon slots", MEMBER(player, "_maxWeaponCount"), MEMBER(player, "_maxWeaponBonus"));
    put_slots(out, "passiveSlots", "build: passive slots", MEMBER(player, "_maxAccessoryCount"), MEMBER(player, "_maxAccessoryBonus"));
    return READ_OK;
}

#define ICONS "tps_lossless_icons"

static enum result read_offer(struct text *out) {
    void *page = alive(PTR(core(), AUTO("LevelUpPage")));
    void *view = PTR(page, "View");
    int32_t *visibility = (int32_t *)MEMBER(view, "m_visibility");
    // Also when this version calls them something else: the build, the clock and the chests do without the cards.
    if (!visibility || *visibility == 1) {
        put(out, "\"open\":false");
        return READ_OK;
    }
    struct list cards = list_of(PTR(page, "_spawnedItems"));
    const char *comma = "";
    put(out, "\"open\":true,\"cards\":[");
    for (int i = 0; i < cards.count && i < 12; i++) {
        void *card = alive(object_at(cards, i));
        if (!card) continue;
        void *item = PTR(card, "_itemData"), *extra = PTR(card, "_wlBreak");
        if (BOOL(card, "_isLimitBreak") && extra) {
            int32_t type = INT(extra, "WeaponType");
            put(out, "%s{\"kind\":\"limit\"", comma);
            if (weapon("offer: weapon of a limit break", type)) put(out, ",\"id\":%d", type);
        } else if (PTR(card, "_data")) {
            int32_t type = INT(card, "_type");
            if (!weapon("offer: item", type)) continue;
            put(out, "%s{\"kind\":\"gear\",\"id\":%d", comma, type);
        } else if (item) {
            put(out, "%s{\"kind\":\"item\"", comma);
            put_quoted(out, "name", "offer: name", PTR(item, AUTO("name")));
        } else continue; // not filled in yet
        put(out, "}");
        comma = ",";
    }
    put(out, "]");
    return READ_OK;
}

static void put_ids(struct text *out, const char *name, const char *what, struct list ids, int step) {
    const char *comma = "";
    put(out, "%s\"%s\":[", out->n ? "," : "", name);
    for (int i = 0; i < ids.count && i < 4000; i++) {
        int32_t id = int_at(ids, i * step);
        if (!weapon(what, id)) continue;
        put(out, "%s%d", comma, id);
        comma = ",";
    }
    put(out, "]");
}
// The game keeps these as a ring of nodes.
static void put_ring(struct text *out, const char *name, const char *what, void *ring) {
    if (!ring) return;
    void *node = PTR(ring, "head");
    int32_t count = INT(ring, "count");
    if (!sane(what, count, 0, 4000)) return;
    const char *comma = "";
    put(out, "%s\"%s\":[", out->n ? "," : "", name);
    for (int32_t i = 0; i < count && node; i++, node = PTR(node, "next")) {
        int32_t id = INT(node, "item");
        if (!weapon(what, id)) continue;
        put(out, "%s%d", comma, id);
        comma = ",";
    }
    put(out, "]");
}

static struct list offered_so_far(struct list now) {
    static uint8_t known[WEAPON_MAX / 8 + 1];
    if (offered_for != run_now) {
        while (offered_count) known[offered_ids[--offered_count] / 8] = 0;
        offered_for = run_now;
    }
    for (int i = 0; i < now.count && offered_count < OFFERED_MAX; i++) {
        int32_t id = int_at(now, i * 2); // pairs of item and weight
        if (!weapon("pool: offered", id) || known[id / 8] >> id % 8 & 1) continue;
        known[id / 8] |= (uint8_t)(1 << id % 8);
        offered_ids[offered_count++] = id;
    }
    return (struct list){(char *)offered_ids, offered_count};
}

static enum result read_pool(struct text *out) {
    if (!hero()) return READ_LATER;
    put_ring(out, "primed", "pool: results a chest may give", STATIC(factory, "_specialWeapons"));
    put_ring(out, "banished", "pool: banished", STATIC(factory, "_banishedWeapons"));
    // The game fills it at the first level-up, so empty says nothing.
    struct list offered = offered_so_far(list_of(STATIC(factory, "_weightedStore")));
    if (offered.count) put_ids(out, "offered", "pool: offered", offered, 1);
    int in_adventure;
    void *collected = PTR(config(&in_adventure), AUTO("CollectedWeapons"));
    if (collected) put_ids(out, "collected", "pool: collected", list_of(collected), 1);
    return READ_OK;
}

static void put_item(struct text *out, int32_t id, struct list levels) {
    void *first = object_at(levels, 0);
    put(out, "{\"id\":%d,\"levels\":%d", id, levels.count);
    put_quoted(out, "name", "items: name", PTR(first, AUTO("name")));
    if (same(PTR(first, AUTO("texture")), ICONS)) put_quoted(out, "art", "items: picture", PTR(first, AUTO("frameName")));
    if (BOOL(first, AUTO("isPowerUp"))) put(out, ",\"passive\":true");
    // Not readable counts as hidden: rather too little on the page than something the game keeps secret.
    char *hidden = MEMBER(first, AUTO("hidden")), *always = MEMBER(first, AUTO("alwaysHidden"));
    if (!hidden || *hidden || !always || *always) put(out, ",\"hidden\":true");
    if (BOOL(first, AUTO("isSpecialOnly"))) put(out, ",\"found\":true");
    for (int i = 0; i < levels.count; i++) {
        int32_t *into = (int32_t *)MEMBER(object_at(levels, i), AUTO("addEvolvedWeapon")); // is it set?, number
        if (into && *(uint8_t *)into && weapon("items: evolves into", into[1])) {
            put(out, ",\"into\":%d", into[1]);
            break;
        }
    }
    if (BOOL(first, AUTO("isEvolution"))) {
        struct list from = list_of(PTR(first, AUTO("evolvesFrom"))), req = list_of(PTR(first, AUTO("requires"))), max = list_of(PTR(first, AUTO("requiresMax")));
        put(out, ",\"evolved\":true");
        if (BOOL(first, AUTO("hasUniqueRequirements")) || INT(first, AUTO("rarity")) < 1 || !(from.count + req.count + max.count)) put(out, ",\"special\":true");
        if (from.count) put_ids(out, "from", "items: evolves from", from, 1);
        if (req.count) put_ids(out, "req", "items: needs", req, 1);
        if (max.count) put_ids(out, "max", "items: needs at the last level", max, 1);
    }
    put(out, "}");
}

static enum result read_items(struct text *out) {
    // The game makes this table when it first needs it; asking its getter would make it, so wait instead.
    struct table weapons = table_of(PTR(PTR(core(), "_dataManager"), "_weaponData"));
    if (!hero() || !weapons.count) return READ_LATER;
    const char *comma = "";
    put(out, "\"list\":[");
    for (int i = 0; i < weapons.count && i < 4000; i++) {
        char *entry = weapons.entries + i * ENTRY;
        if (entry_hash(entry) < 0) continue;
        struct list levels = list_of(entry_object(entry));
        if (!levels.count || !object_at(levels, 0) || !weapon("items: number", entry_key(entry)) || !sane("items: levels", levels.count, 1, 200)) continue;
        put(out, "%s", comma);
        put_item(out, entry_key(entry), levels);
        comma = ",";
    }
    put(out, "]");
    items_for = run_now;
    return READ_OK;
}

#define PRIZE_EVOLUTION 6

static enum result read_chests(struct text *out) {
    void *stage = alive(PTR(core(), "_stage"));
    if (!hero() || !stage) return READ_LATER;
    int32_t type = INT(stage, "_stageType");
    struct list rows = stage_rows(type);
    if (!rows.count || !sane("chests: stage", type, 0, WEAPON_MAX)) return READ_LATER;
    const char *comma = "";
    put(out, "\"stage\":%d,\"minutes\":[", type);
    for (int i = 0; i < rows.count && i < 200; i++) {
        void *row = object_at(rows, i);
        if (!row) continue;
        int32_t minute = INT(row, AUTO("minute"));
        if (!sane("chests: minute", minute, 0, 10000)) continue;
        put(out, "%s{\"at\":%d", comma, minute);
        comma = ",";
        struct list bosses = list_of(PTR(row, AUTO("bosses")));
        int named = 0;
        for (int j = 0; j < bosses.count && j < 100; j++) named += *(uint8_t *)(bosses.data + j * 8) != 0; // is it set?, which
        if (named) put(out, ",\"bosses\":%d", named);
        void *chest = PTR(row, AUTO("treasure"));
        if (named && chest) {
            struct list prizes = list_of(PTR(chest, AUTO("prizeTypes")));
            int evolves = 0;
            for (int j = 0; j < prizes.count && j < 100; j++) evolves |= *(uint8_t *)(prizes.data + j * 8) && int_at(prizes, j * 2 + 1) == PRIZE_EVOLUTION;
            put(out, ",\"evolves\":%s", evolves ? "true" : "false");
            // Chances for five, three and one item. The last one decides whether there is a chest at all.
            struct list chances = list_of(PTR(chest, AUTO("chances")));
            float chance = chances.count > 2 ? ((float *)chances.data)[2] : -1;
            if (chance >= 0 && chance < 1000000) put(out, ",\"chance\":%d", (int)chance);
        }
        struct list events = list_of(PTR(row, AUTO("events")));
        const char *inner = "";
        for (int j = 0; j < events.count && j < 20; j++) {
            void *kind = PTR(object_at(events, j), AUTO("eventType"));
            if (!kind || !in(il.string_length(kind), 1, 64)) continue;
            put(out, "%s\"", *inner ? "," : ",\"events\":[");
            inner = "]";
            put_string(out, kind);
            put(out, "\"");
        }
        put(out, "%s}", inner);
    }
    put(out, "]");
    chests_for = run_now;
    chests_stage = type;
    return READ_OK;
}

enum result reader_read(enum topic topic, struct text *out) {
    static enum result (*const readers[TOPICS])(struct text *) = {read_run, read_build, read_offer, read_pool, read_items, read_chests};
    out->n = 0;
    out->s[0] = 0;
    out->full = 0;
    missing = NULL;
    enum result result = readers[topic](out);
    if (out->full) {
        reject("a whole topic: too long to send");
        return READ_LATER;
    }
    // Part of a topic can be missing for good and the rest still be right: the page shows what it gets.
    return result == READ_LATER && missing ? READ_NEVER : result;
}
