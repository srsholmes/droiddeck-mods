#include "reader.h"

#include <math.h>
#include <stdarg.h>
#include <stdio.h>
#include <string.h>

const char *const topic_names[TOPICS] = {"place", "party", "bag", "flags", "battle"};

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

// ---- objects
// Each place in the code that names a field looks its position up once and keeps it. A field sits at the same
// position in every subclass, so one lookup is enough. A null object gives 0 or null, never a crash.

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
        m_ ? *(int32_t *)m_ : 0;             \
    })
// For numbers where 0 means something: -1 when the field is not there, and the callers leave it out.
#define AMOUNT(object, name)                 \
    ({                                       \
        char *m_ = MEMBER(object, name);     \
        m_ ? *(int32_t *)m_ : -1;            \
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
    void **items;
    int count;
};
static struct list list_of(void *list) {
    void *items = PTR(list, "_items");
    int count = INT(list, "_size");
    if (!items || count < 0 || count > array_length(items)) count = 0;
    return (struct list){count ? (void **)array_data(items) : NULL, count};
}

// Dictionary entries are {int hash, int next, key, value}. A hash below 0 marks a free one.
struct table {
    char *entries;
    int count;
};
static struct table table_of(void *dictionary) {
    void *entries = PTR(dictionary, "entries");
    int count = INT(dictionary, "count");
    if (!entries || count < 0 || count > array_length(entries)) count = 0;
    return (struct table){count ? array_data(entries) : NULL, count};
}
#define ENTRY_INT_INT 16    // hash, next, int key, int value
#define ENTRY_KEY_OBJECT 24 // hash, next, key (int or object), object value
static int32_t entry_hash(char *entry) { return *(int32_t *)entry; }
static void *entry_object(char *entry) { return *(void **)(entry + 16); }

// ---- classes and calls

struct holder {
    const char *space, *name;
    void *klass;
    size_t at;
    int state;
};
static struct holder users = {.space = "Last.Management", .name = "UserDataManager"};
static struct holder scenes = {.space = "Last.Management", .name = "SceneManager"};
static struct holder storage = {.space = "Last.Interpreter", .name = "DataStorage"};
static struct holder battles = {.space = "Last.Battle", .name = "BattlePlugManager"};

static void *game_image(void) {
    static void *image;
    if (image) return image;
    size_t count = 0;
    void **assemblies = il.domain_get_assemblies(il.domain_get(), &count);
    for (size_t i = 0; assemblies && i < count; i++) {
        void *candidate = il.assembly_get_image(assemblies[i]);
        const char *name = candidate ? il.image_get_name(candidate) : NULL;
        if (name && (!strcmp(name, "Assembly-CSharp.dll") || !strcmp(name, "Assembly-CSharp"))) image = candidate;
    }
    return image;
}

// The one object behind a static "instance" field, only if the game has already made it. Never creates it.
static void *instance(struct holder *h) {
    if (!h->state) {
        void *image = game_image();
        if (!image) return NULL;
        h->klass = il.class_from_name(image, h->space, h->name);
        void *field = h->klass ? il.class_get_field_from_name(h->klass, "instance") : NULL;
        h->state = field ? 1 : 2;
        if (field) h->at = il.field_get_offset(field);
    }
    if (h->state == 2) {
        missing = h->name;
        return NULL;
    }
    char *statics = il.class_get_static_field_data(h->klass);
    return statics ? *(void **)(statics + h->at) : NULL;
}

// Calls a method without arguments. Null when it is not there or throws.
static void *call(void *object, const char *name) {
    if (!object) return NULL;
    void *method = il.class_get_method_from_name(il.object_get_class(object), name, 0);
    if (!method) {
        missing = name;
        return NULL;
    }
    void *error = NULL;
    void *result = il.runtime_invoke(method, object, NULL, &error);
    return error ? NULL : result;
}
static int32_t call_int(void *object, const char *name) {
    void *boxed = call(object, name);
    return boxed ? *(int32_t *)il.object_unbox(boxed) : -1;
}

static int in(int32_t value, int32_t low, int32_t high) { return value >= low && value <= high; }

// The first number of a row of the game's master tables is its id.
static int32_t master_id(void *row) {
    void *values = PTR(row, "valueIntList");
    return array_length(values) > 0 ? *(int32_t *)array_data(values) : 0;
}

// ---- topics

void reader_start(const struct il2cpp *functions) { il = *functions; }
const char *reader_missing(void) { return missing; }

static struct list corps(void) { return list_of(PTR(instance(&users), AUTO("corpsList"))); }

int reader_stage(void) {
    missing = NULL;
    if (!il.thread_current()) return 2; // the engine has not started on this thread yet
    void *user = instance(&users);
    if (!user) return 2;
    if (INT(user, AUTO("CurrentMapId")) <= 0) return 3;
    struct list seats = corps();
    for (int i = 0; i < seats.count; i++)
        if (INT(PTR(seats.items[i], "saveData"), "characterId") > 0) return 4;
    return 3;
}

static int fighting(void) { return BOOL(instance(&battles), "isBattle"); }

// The field scene hangs in the scene tree under a name; its class is the sure sign.
static void *field_map(void) {
    struct table managers = table_of(PTR(instance(&scenes), "activeSceneDic"));
    for (int i = 0; i < managers.count; i++) {
        char *m = managers.entries + i * ENTRY_KEY_OBJECT;
        if (entry_hash(m) < 0) continue;
        struct table elements = table_of(PTR(entry_object(m), "sceneList"));
        for (int j = 0; j < elements.count; j++) {
            char *e = elements.entries + j * ENTRY_KEY_OBJECT;
            void *scene = entry_hash(e) < 0 ? NULL : PTR(entry_object(e), AUTO("SceneComponent"));
            if (scene && !strcmp(il.class_get_name(il.object_get_class(scene)), "FieldMap")) return scene;
        }
    }
    return NULL;
}

// The same sum as the game's FieldController.WorldPositionToCellPosition: 16 units to a tile, 0,0 in the middle of
// the room, y up. The room can be a part of its map file; then its corner is added.
static int player_tile(int32_t *x, int32_t *y) {
    void *controller = PTR(field_map(), "fieldController");
    void *asset = PTR(PTR(PTR(controller, "mapManager"), "currentMapModel"), "assetData");
    int32_t *range = (int32_t *)MEMBER(asset, "mapRange"); // x, y, width, height
    if (!range || !in(range[0], 0, 1024) || !in(range[1], 0, 1024) || !in(range[2], 1, 1024) || !in(range[3], 1, 1024)) return 0;
    void *boxed = call(call(PTR(controller, "player"), "get_transform"), "get_position");
    if (!boxed) return 0;
    float *at = il.object_unbox(boxed);
    if (!isfinite(at[0]) || !isfinite(at[1]) || fabsf(at[0]) > 20000 || fabsf(at[1]) > 20000) return 0;
    int32_t cx = (int32_t)floorf((float)range[2] * 0.5f + at[0] / 16), cy = (int32_t)floorf((float)range[3] * 0.5f - at[1] / 16);
    if (!in(cx, 0, range[2] - 1) || !in(cy, 0, range[3] - 1)) return 0;
    *x = range[0] + cx;
    *y = range[1] + cy;
    return 1;
}

static enum result read_place(struct text *out) {
    static int32_t last_map, last_x = -1, last_y;
    void *user = instance(&users);
    if (!user) return READ_LATER;
    int32_t map = INT(user, AUTO("CurrentMapId"));
    if (!in(map, 1, 100000)) return READ_OK; // no save loaded: an empty message
    if (map != last_map) last_x = -1;
    last_map = map;
    int32_t x, y;
    if (player_tile(&x, &y)) last_x = x, last_y = y;
    else if (!fighting()) last_x = -1; // in a fight the room is put away: keep where the party stood
    put(out, "\"map\":%d", map);
    if (last_x >= 0) put(out, ",\"x\":%d,\"y\":%d", last_x, last_y);
    return READ_OK;
}

static struct list battle_units(const char *which) {
    void *control = PTR(instance(&battles), AUTO("BattleStatusControl"));
    void *info = PTR(control, AUTO("BattleStatusControlInfo"));
    return which[6] == 'P' ? list_of(PTR(info, "battlePlayerDatas")) : list_of(PTR(info, "battleEnemyDatas"));
}
static void *unit_parameter(void *unit) { return PTR(PTR(unit, AUTO("BattleUnitDataInfo")), AUTO("Parameter")); }

static void put_amount(struct text *out, const char *name, int32_t value) {
    if (in(value, 0, 9999999)) put(out, ",\"%s\":%d", name, value);
}

// The conditions on a fighter are rows of the game's condition table. 607 is riding Magitek armour.
enum { RIDES_ARMOUR = 607 };
static int has_condition(void *parameter, int32_t type) {
    struct list conditions = list_of(PTR(parameter, AUTO("CurrentConditionList")));
    for (int i = 0; i < conditions.count && i < 64; i++)
        if (call_int(conditions.items[i], "get_ConditionType") == type) return 1;
    return 0;
}

// Nobody can aim at this one: it has gone into its shell, or is not on stage yet. The table says which conditions do that.
static int out_of_reach(void *parameter) {
    struct list conditions = list_of(PTR(parameter, AUTO("CurrentConditionList")));
    for (int i = 0; i < conditions.count && i < 64; i++)
        if (call_int(conditions.items[i], "get_AttackTarget") > 0) return 1;
    return 0;
}

static void put_member(struct text *out, void *character) {
    void *save = PTR(character, "saveData");
    int32_t id = INT(save, "characterStatusId");
    if (!in(id, 1, 9999)) return;
    if (out->s[out->n - 1] == '}') put(out, ",");
    put(out, "{\"id\":%d", id);
    void *name = PTR(save, "name");
    if (name && in(il.string_length(name), 1, 64)) {
        put(out, ",\"name\":\"");
        put_string(out, name);
        put(out, "\"");
    }
    // A fight has its own copies of the characters (GetOwnedCharactersClone): the same id, another object.
    void *parameter = PTR(character, "parameter");
    if (fighting()) {
        struct list players = battle_units("battlePlayer");
        int32_t own = INT(save, "id");
        for (int i = 0; own > 0 && i < players.count; i++)
            if (INT(PTR(PTR(players.items[i], AUTO("ownedCharacterData")), "saveData"), "id") == own && unit_parameter(players.items[i])) parameter = unit_parameter(players.items[i]);
    }
    if (parameter) {
        int32_t level = call_int(parameter, "ConfirmedLevel");
        if (in(level, 1, 999)) put(out, ",\"level\":%d", level);
        put_amount(out, "hp", AMOUNT(parameter, "currentHP"));
        put_amount(out, "maxHp", call_int(parameter, "ConfirmedMaxHp"));
        put_amount(out, "mp", AMOUNT(parameter, "currentMP"));
        put_amount(out, "maxMp", call_int(parameter, "ConfirmedMaxMp"));
        if (has_condition(parameter, RIDES_ARMOUR)) put(out, ",\"armour\":true");
    }
    int32_t esper = INT(save, "magicStoneId");
    if (in(esper, 1, 99999)) put(out, ",\"esper\":%d", esper);

    const char *comma = "";
    struct list commands = list_of(PTR(character, AUTO("CommandList")));
    put(out, ",\"commands\":[");
    for (int i = 0; i < commands.count && i < 16; i++) {
        int32_t command = master_id(commands.items[i]);
        if (!in(command, 1, 99999)) continue;
        put(out, "%s%d", comma, command);
        comma = ",";
    }
    put(out, "],\"skills\":[");
    comma = "";
    struct list abilities = list_of(PTR(character, AUTO("OwnedAbilityList")));
    for (int i = 0; i < abilities.count && i < 400; i++) {
        void *skill = PTR(abilities.items[i], "saveData");
        int32_t content = INT(skill, "contentId"), percent = INT(skill, "skillLevel");
        if (!in(content, 1, 99999) || !in(percent, 1, 100)) continue;
        put(out, "%s[%d,%d]", comma, content, percent);
        comma = ",";
    }
    put(out, "]}");
}

static enum result read_party(struct text *out) {
    void *user = instance(&users);
    if (!user) return READ_LATER;
    struct list seats = corps(), owned = list_of(PTR(user, AUTO("OwnedCharacterList")));
    put(out, "\"members\":[");
    for (int i = 0; i < seats.count && i < 12; i++) {
        int32_t wanted = INT(PTR(seats.items[i], "saveData"), "characterId");
        for (int j = 0; wanted > 0 && j < owned.count; j++)
            if (INT(PTR(owned.items[j], "saveData"), "id") == wanted) {
                put_member(out, owned.items[j]);
                break;
            }
    }
    put(out, "]");
    return READ_OK;
}

static enum result read_bag(struct text *out) {
    void *user = instance(&users);
    if (!user) return READ_LATER;
    struct table items = table_of(PTR(user, "normalOwnedItems"));
    const char *comma = "";
    put(out, "\"items\":[");
    for (int i = 0; i < items.count && i < 2000; i++) {
        char *entry = items.entries + i * ENTRY_KEY_OBJECT;
        if (entry_hash(entry) < 0) continue;
        void *save = PTR(entry_object(entry), "saveData");
        int32_t content = INT(save, "contentId"), count = INT(save, "count");
        if (!in(content, 1, 99999) || !in(count, 1, 999)) continue;
        put(out, "%s[%d,%d]", comma, content, count);
        comma = ",";
    }
    put(out, "]");
    return READ_OK;
}

static int put_flags(struct text *out, const char *name, void *flags) {
    void *bits = PTR(flags, "bits");
    int32_t words = array_length(bits);
    if (!in(words, 1, 1024)) return 0;
    // The real game makes room for 128 words and uses the first 1024 bits.
    if (words > 32) words = 32;
    put(out, "%s\"%s\":\"", out->n ? "," : "", name);
    for (int i = 0; i < words; i++) put(out, "%08x", ((uint32_t *)array_data(bits))[i]);
    put(out, "\"");
    return 1;
}

static enum result read_flags(struct text *out) {
    void *data = instance(&storage);
    if (!data) return READ_LATER;
    return put_flags(out, "story", PTR(data, "scenario")) && put_flags(out, "treasure", PTR(data, "treasure")) ? READ_OK : READ_LATER;
}

// The plug that remembers what was stolen counts under monster id * 100 + the enemy's number. -1: not known.
static int stolen(void *plug, int32_t monster, int32_t uid) {
    void **dictionary = (void **)MEMBER(plug, "stealedTargetsDic");
    if (!dictionary) return -1;
    struct table done = table_of(*dictionary);
    for (int i = 0; i < done.count; i++) {
        int32_t *e = (int32_t *)(done.entries + i * ENTRY_INT_INT);
        if (e[0] >= 0 && e[2] == monster * 100 + uid) return e[3] > 0;
    }
    return 0;
}

static enum result read_battle(struct text *out) {
    void *plug = instance(&battles);
    char *on = MEMBER(plug, "isBattle");
    if (missing) return READ_LATER; // the name is not there: say nothing, not "no fight"
    if (!on || !*on) {
        put(out, "\"on\":false");
        return READ_OK;
    }
    put(out, "\"on\":true");
    // Where the game itself looks it up. The plug has a MonsterParty of its own, but nothing fills it in.
    void *staged = PTR(PTR(plug, AUTO("InstantiateManager")), AUTO("battleEnemyInstanceData"));
    int32_t scene = master_id(PTR(staged, AUTO("monsterParty")));
    if (in(scene, 1, 99999)) put(out, ",\"party\":%d", scene);
    struct list enemies = battle_units("battleEnemy");
    if (!enemies.count) return READ_OK;
    void *thief = PTR(plug, AUTO("BattleStealItemPlug"));
    const char *comma = "";
    put(out, ",\"enemies\":[");
    for (int i = 0; i < enemies.count && i < 16; i++) {
        void *enemy = enemies.items[i];
        int32_t id = master_id(PTR(enemy, AUTO("MonsterMaster"))), uid = INT(enemy, AUTO("UniqueId"));
        if (!in(id, 1, 99999)) continue;
        put(out, "%s{\"uid\":%d,\"id\":%d", comma, uid, id);
        comma = ",";
        void *parameter = unit_parameter(enemy);
        if (parameter) {
            put_amount(out, "hp", AMOUNT(parameter, "currentHP"));
            put_amount(out, "maxHp", call_int(parameter, "ConfirmedMaxHp"));
            void *resistances = call(parameter, "ConfirmedResistanceAttributeList");
            if (resistances) {
                struct table kinds = table_of(resistances);
                const char *inner = "";
                put(out, ",\"res\":[");
                for (int j = 0; j < kinds.count && j < 64; j++) {
                    int32_t *e = (int32_t *)(kinds.entries + j * ENTRY_INT_INT);
                    if (e[0] < 0 || !in(e[2], 1, 8)) continue;
                    put(out, "%s[%d,%d]", inner, e[2], e[3]);
                    inner = ",";
                }
                put(out, "]");
            }
            if (out_of_reach(parameter)) put(out, ",\"hidden\":true");
        }
        int robbed = stolen(thief, id, uid);
        if (robbed >= 0) put(out, ",\"robbed\":%s", robbed ? "true" : "false");
        put(out, "}");
    }
    put(out, "]");
    return READ_OK;
}

enum result reader_read(enum topic topic, struct text *out) {
    static enum result (*const readers[TOPICS])(struct text *) = {read_place, read_party, read_bag, read_flags, read_battle};
    out->n = 0;
    out->s[0] = 0;
    out->full = 0;
    missing = NULL;
    enum result result = readers[topic](out);
    if (out->full) return READ_LATER;
    // Part of a topic can be missing for good and the rest still be right: the page shows what it gets.
    return result == READ_LATER && missing ? READ_NEVER : result;
}
