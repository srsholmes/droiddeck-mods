#include "reader.h"

#include <math.h>
#include <stdarg.h>
#include <stdio.h>
#include <string.h>

const char *const topic_names[TOPICS] = {"place", "outline", "rooms", "icons", "ori", "quests"};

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

// A whole number without the cost of printf: an outline has thousands of them.
static void put_int(struct text *t, int32_t value) {
    char digits[12];
    int n = 0;
    uint32_t rest = value < 0 ? 0u - (uint32_t)value : (uint32_t)value;
    do digits[n++] = (char)('0' + rest % 10);
    while (rest /= 10);
    if (value < 0) digits[n++] = '-';
    if (t->full || t->n + (size_t)n + 1 >= TEXT_MAX) {
        t->full = 1;
        return;
    }
    while (n) t->s[t->n++] = digits[--n];
    t->s[t->n] = 0;
}

// A game string as JSON text without the quotes. Broken surrogate pairs become "?".
static void put_string(struct text *t, void *string, int32_t max) {
    int32_t length = il.string_length(string);
    const uint16_t *s = il.string_chars(string);
    if (length > max) length = max;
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

// Within its range, or noted for the log and left out.
static int sane(const char *what, int32_t value, int32_t low, int32_t high) {
    if (value >= low && value <= high) return 1;
    if (value != NONE) reject(what);
    return 0;
}

// ---- objects
// Each place in the code that names a field looks its position up once and keeps it for that class. A null object gives
// null or NONE, never a crash.

struct slot {
    void *klass;
    size_t at;
    int state; // 0 not looked up, 1 found, 2 not in this version
};

// `quiet`: the class may well be another one, so a missing name says nothing about the version.
static char *member(void *object, const char *name, const char *other, int quiet, struct slot *slot) {
    if (!object) return NULL;
    void *klass = il.object_get_class(object);
    if (slot->klass != klass) {
        void *field = il.class_get_field_from_name(klass, name);
        if (!field && other) field = il.class_get_field_from_name(klass, other);
        slot->klass = klass;
        slot->state = field ? 1 : 2;
        if (field) slot->at = il.field_get_offset(field);
    }
    if (slot->state == 2) {
        if (!quiet) missing = name;
        return NULL;
    }
    return (char *)object + slot->at;
}

#define MEMBER2(object, name, other, quiet)                  \
    ({                                                       \
        static struct slot slot_;                            \
        member((object), (name), (other), (quiet), &slot_);  \
    })
#define MEMBER(object, name) MEMBER2(object, name, NULL, 0)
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
#define BYTE(object, name)                   \
    ({                                       \
        char *m_ = MEMBER(object, name);     \
        m_ ? *(uint8_t *)m_ : 0;             \
    })
#define AUTO(name) "<" name ">k__BackingField"

// C# arrays: length at 0x18, first element at 0x20.
static int32_t array_length(void *array) { return array ? *(int32_t *)((char *)array + 0x18) : 0; }
static char *array_data(void *array) { return (char *)array + 0x20; }

struct items {
    char *data; // elements, entries or slots, one after the other
    int count;
};
static struct items items_of(void *array, int32_t count) {
    if (!array || count < 0 || count > array_length(array)) count = 0;
    return (struct items){count ? array_data(array) : NULL, count};
}
// The three collections. This runtime calls a dictionary's fields "entries" and "count"; newer ones put "_" before.
static struct items list_of(void *list) { return items_of(PTR(list, "_items"), INT(list, "_size")); }
static struct items table_of(void *table) {
    char *array = MEMBER2(table, "entries", "_entries", 0), *count = MEMBER2(table, "count", "_count", 0);
    return items_of(array ? *(void **)array : NULL, count ? *(int32_t *)count : 0);
}
static struct items set_of(void *set) {
    char *array = MEMBER2(set, "_slots", "m_slots", 0), *count = MEMBER2(set, "_lastIndex", "m_lastIndex", 0);
    return items_of(array ? *(void **)array : NULL, count ? *(int32_t *)count : 0);
}
static void *object_at(struct items l, int i) { return ((void **)l.data)[i]; }

// Entries are {int hash, int next, key, value}. A hash below 0 marks a free one.
#define ENTRY 24 // with an object as key, or an object as value: the value is at 16
#define SMALL_ENTRY 16 // with a number as key and a byte as value: the value is at 12
#define VALUE(entry) ((entry) + 16)
static int used(const char *entry) { return *(const int32_t *)entry >= 0; }

// ---- the game's classes

struct holder {
    const char *space, *name;
    void *klass;
    int state; // 0 not looked up, 1 found, 2 not in this version
};
static struct holder Machine = {.space = "", .name = "GameStateMachine"}, Controller = {.space = "", .name = "GameController"}, World = {.space = "", .name = "GameWorld"},
                     Characters = {.space = "Game", .name = "Characters"}, Player = {.space = "", .name = "PlayerUberStateGroup"}, States = {.space = "Moon", .name = "UberStateController"},
                     Quests = {.space = "", .name = "QuestsController"};

static int find_class(struct holder *h) {
    if (!h->state) {
        size_t count = 0;
        void **assemblies = il.domain_get_assemblies(il.domain_get(), &count);
        if (!assemblies || !count) return 0;
        for (size_t i = 0; i < count && !h->klass; i++) {
            void *image = il.assembly_get_image(assemblies[i]);
            if (image) h->klass = il.class_from_name(image, h->space, h->name);
        }
        h->state = h->klass ? 1 : 2;
    }
    if (h->state == 2) missing = h->name;
    return h->state == 1;
}
static void *static_object(struct holder *h, const char *name, struct slot *slot) {
    if (!find_class(h)) return NULL;
    if (!slot->state) {
        slot->klass = il.class_get_field_from_name(h->klass, name);
        slot->state = slot->klass ? 1 : 2;
    }
    if (slot->state == 2) {
        missing = name;
        return NULL;
    }
    void *value = NULL;
    il.field_static_get_value(slot->klass, &value);
    return value;
}
#define STATIC(holder, name)                        \
    ({                                              \
        static struct slot slot_;                   \
        static_object(&(holder), (name), &slot_);   \
    })

// For values that say nothing on their own when a name is missing, because "no" is an answer too: whether every name
// asked for since `before = missing, missing = NULL` was there.
static int all_there(const char *before) {
    if (missing) return 0;
    missing = before;
    return 1;
}

// Unity objects outlive their destruction as an empty shell without its native half.
static void *alive(void *object) { return object && PTR(object, "m_CachedPtr") ? object : NULL; }

// ---- stored states
// Everything the game remembers (picked up, opened, how far a quest is) lies in one store: group number -> state number
// -> value. The state objects have a value too, but only as a copy that can be old.

struct cached {
    void *state; // whose place this is
    char *entries;
    int index;
};
struct value {
    int found;
    float number;
};

static int32_t id_of(void *owner) { return INT(PTR(owner, "m_id"), "m_id"); }

static int key_is(char *entry, int32_t id) { return used(entry) && INT(*(void **)(entry + 8), "m_id") == id; }

static void *group_of(int32_t id) {
    static void *store_then, *group_then;
    static int32_t id_then = NONE;
    void *store = STATIC(States, "m_currentStateValueStore");
    void *map = PTR(store, "m_groupMap");
    if (map && map == store_then && id == id_then) return group_then;
    struct items groups = table_of(map);
    for (int i = 0; i < groups.count; i++) {
        char *entry = groups.data + i * ENTRY;
        if (!key_is(entry, id)) continue;
        store_then = map;
        id_then = id;
        return group_then = *(void **)VALUE(entry);
    }
    return NULL;
}

// Where a number lies in a table; the place found last time is tried first.
static char *place_of(struct items table, void *state, int32_t id, struct cached *cached) {
    if (cached->state == state && cached->entries == table.data && cached->index < table.count) {
        char *entry = table.data + cached->index * ENTRY;
        if (key_is(entry, id)) return VALUE(entry);
    }
    for (int i = 0; i < table.count; i++) {
        char *entry = table.data + i * ENTRY;
        if (!key_is(entry, id)) continue;
        *cached = (struct cached){state, table.data, i};
        return VALUE(entry);
    }
    return NULL;
}

// A yes-or-no state. Not in the store: the game has not touched it, so its default counts.
static int is_set(void *state, struct cached *cached) {
    void *group = group_of(id_of(PTR(state, "Group")));
    char *value = place_of(table_of(PTR(group, "m_boolStateMap")), state, id_of(state), cached);
    return value ? *(uint8_t *)value != 0 : BYTE(state, "DefaultValue") != 0;
}

// The state behind a quest is a number of any kind.
static struct value number_of(void *state) {
    static struct cached none;
    none.state = NULL;
    void *owner = MEMBER2(state, "Group", NULL, 1), *group;
    if (!owner || !(group = group_of(id_of(*(void **)owner)))) return (struct value){0};
    int32_t id = id_of(state);
    char *value;
    if ((value = place_of(table_of(PTR(group, "m_intStateMap")), state, id, &none))) return (struct value){1, (float)*(int32_t *)value};
    if ((value = place_of(table_of(PTR(group, "m_byteStateMap")), state, id, &none))) return (struct value){1, (float)*(uint8_t *)value};
    if ((value = place_of(table_of(PTR(group, "m_boolStateMap")), state, id, &none))) return (struct value){1, *(uint8_t *)value ? 1.0f : 0.0f};
    if ((value = place_of(table_of(PTR(group, "m_floatStateMap")), state, id, &none))) return (struct value){1, *(float *)value};
    return (struct value){0};
}

// ---- where we are

enum { IN_MENU, LOADING, IN_SCENE, PLAYING };
static const char *const words[] = {"menu", "loading", "scene", "play"};
static int doing;
static void *area_now;    // RuntimeGameWorldArea. Compared; followed only in the same tick
static int32_t area_id;   // its number, 0: unknown
static int save;          // goes up each time the title screen is reached: another save may follow

static void *player(void) { return PTR(PTR(alive(STATIC(Player, "Instance")), "PlayerUberState"), "m_state"); }

void reader_start(const struct il2cpp *functions) { il = *functions; }
const char *reader_missing(void) { return missing; }
int reader_area(void) { return area_id; }

int reader_stage(void) {
    if (!il.thread_current()) return 2; // the engine has not started on this thread yet
    missing = NULL;
    void *machine = STATIC(Machine, "m_instance");
    if (missing) reject("the game's state: this version calls it something else");
    if (!machine) return 2;
    int32_t state = INT(machine, AUTO("CurrentState"));
    if (state == NONE) reject("place: no state of the game under the name known here");
    static int at_title;
    int title = state == 1 || state == 2;
    if (title && !at_title) save++;
    at_title = title;
    void *controller = alive(STATIC(Controller, "Instance"));
    doing = !sane("place: state of the game", state, 0, 7) ? LOADING
            : BYTE(controller, "m_isLoadingGame") || state == 0 ? LOADING
            : state == 3 ? PLAYING
            : state == 5 || state == 7 ? IN_SCENE
                                       : IN_MENU;
    area_now = NULL;
    area_id = 0;
    if (doing != PLAYING) return 3;
    void *world = alive(STATIC(World, "Instance"));
    void *area = PTR(world, "CurrentArea");
    int32_t id = INT(alive(PTR(area, "Area")), "WorldMapAreaUniqueID");
    if (sane("place: area", id, 1, 63)) {
        area_now = area;
        area_id = id;
    }
    return 4;
}

// ---- topics

#define ROOM_MAX 512
static int32_t room_ids[ROOM_MAX]; // of the area whose outline was read last
static int room_count, rooms_of;   // the area's number

static int tenth(float value) { return (int)lroundf(value * 10); }
static int on_map(float x, float y) { return isfinite(x) && isfinite(y) && fabsf(x) < 30000 && fabsf(y) < 30000; }

static enum result read_place(struct text *out) {
    put(out, "\"doing\":\"%s\",\"save\":%d", words[doing], save);
    if (doing != PLAYING) return READ_OK;
    if (area_id) put(out, ",\"area\":%d", area_id);
    void *sein = alive(STATIC(Characters, "m_sein"));
    void *movement = alive(PTR(alive(PTR(sein, "PlatformBehaviour")), "PlatformMovement"));
    float *at = (float *)MEMBER(movement, "m_prevPosition");
    if (!at || (at[0] == 0 && at[1] == 0)) return READ_OK; // not placed yet
    if (!on_map(at[0], at[1])) {
        reject("place: position");
        return READ_OK;
    }
    put(out, ",\"x\":%d,\"y\":%d", (int)lroundf(at[0]), (int)lroundf(at[1]));
    return READ_OK;
}

#define ROOMS_PER_SLICE 40
static enum result read_outline(int first, struct text *out) {
    static int next, of;
    if (first) {
        next = 0;
        of = area_id;
        rooms_of = room_count = 0;
        put(out, "\"area\":%d,\"rooms\":[", area_id);
    } else if (of != area_id) return READ_LATER;
    void *cage = alive(PTR(alive(PTR(area_now, "Area")), "CageStructureTool"));
    struct items points = list_of(PTR(cage, "Vertices")), rooms = list_of(PTR(cage, "Faces"));
    if (!rooms.count || rooms.count > ROOM_MAX) {
        if (rooms.count) reject("outline: number of rooms");
        return READ_LATER;
    }
    for (int end = next + ROOMS_PER_SLICE; next < end && next < rooms.count; next++) {
        void *room = object_at(rooms, next);
        struct items corners = list_of(PTR(room, "Vertices"));
        room_ids[next] = INT(room, "ID");
        put(out, next ? ",[" : "[");
        const char *comma = "";
        for (int i = 0; i < corners.count && i < 200; i++) {
            int32_t index = ((int32_t *)corners.data)[i];
            float *at = index >= 0 && index < points.count ? (float *)MEMBER(object_at(points, index), "Position") : NULL;
            if (!at || !on_map(at[0], at[1])) {
                reject("outline: a corner");
                continue;
            }
            put(out, "%s", comma);
            put_int(out, tenth(at[0]));
            put(out, ",");
            put_int(out, tenth(at[1]));
            comma = ",";
        }
        put(out, "]");
    }
    if (next < rooms.count) return READ_MORE;
    put(out, "]");
    room_count = rooms.count;
    rooms_of = area_id;
    return READ_OK;
}

static enum result read_rooms(struct text *out) {
    if (rooms_of != area_id) return READ_LATER;
    void *info = PTR(player(), "AreaMapInfo");
    struct items areas = table_of(PTR(info, "m_areaFaceData"));
    if (!info) return READ_LATER;
    struct items states = {0};
    for (int i = 0; i < areas.count; i++) {
        char *entry = areas.data + i * ENTRY;
        if (used(entry) && *(int32_t *)(entry + 8) == area_id) states = table_of(*(void **)VALUE(entry));
    }
    // Room number -> state, in a small table of our own, so that each list is walked once.
    static int32_t keys[2048];
    static uint8_t values[2048];
    memset(keys, -1, sizeof keys);
    for (int i = 0; i < states.count && i < ROOM_MAX; i++) {
        char *entry = states.data + i * SMALL_ENTRY;
        int32_t id = *(int32_t *)(entry + 8);
        uint8_t state = *(uint8_t *)(entry + 12);
        if (!used(entry) || id < 0 || !sane("rooms: state", state, 0, 2)) continue;
        uint32_t at = (uint32_t)id * 2654435761u >> 21;
        while (keys[at] != -1 && keys[at] != id) at = (at + 1) & 2047;
        keys[at] = id;
        values[at] = state;
    }
    put(out, "\"save\":%d,\"area\":%d,\"seen\":\"", save, area_id);
    for (int i = 0; i < room_count; i++) {
        uint32_t at = (uint32_t)room_ids[i] * 2654435761u >> 21;
        while (keys[at] != -1 && keys[at] != room_ids[i]) at = (at + 1) & 2047;
        put(out, "%c", '0' + (keys[at] == room_ids[i] ? values[at] : 0));
    }
    put(out, "\"");
    return READ_OK;
}

static int same_guid(void *a, void *b) {
    if (!a || !b) return 0;
    if (a == b) return 1;
    int32_t *x = (int32_t *)MEMBER(a, "A"), *y = (int32_t *)MEMBER(b, "A"); // A, B, C and D follow one another
    return x && y && !memcmp(x, y, 16);
}

#define ICON_MAX 256
#define ICONS_PER_SLICE 24
enum { TAKEN = 1, SECRET = 2, REVEALED = 4, HAS_STATE = 8, HAS_CONDITION = 16 };
static enum result read_icons(int first, struct text *out) {
    static struct cached places[ICON_MAX], all_place;
    static int next, of, everything, readable, unreadable;
    if (first) {
        next = readable = unreadable = 0;
        of = area_id;
        put(out, "\"save\":%d,\"area\":%d,\"list\":[", save, area_id);
    } else if (of != area_id) return READ_LATER;
    void *world = alive(STATIC(World, "Instance"));
    struct items icons = list_of(PTR(area_now, "Icons"));
    if (!PTR(area_now, "Icons")) return READ_LATER;
    if (icons.count > ICON_MAX) {
        reject("icons: number of icons");
        icons.count = ICON_MAX;
    }
    if (first) {
        void *state = PTR(world, "AllMapIconsRevealed");
        const char *before = missing;
        missing = NULL;
        everything = state && is_set(state, &all_place) && all_there(before);
    }
    struct items revealed = set_of(PTR(world, "m_revealedIcons"));
    for (int end = next + ICONS_PER_SLICE; next < end && next < icons.count; next++) {
        void *icon = object_at(icons, next);
        float *at = (float *)MEMBER(icon, "Position");
        int32_t kind = INT(icon, "Icon");
        if (!at || !on_map(at[0], at[1]) || !sane("icons: kind", kind, 0, 255)) continue;
        void *state = PTR(icon, "IsCollectedState"), *guid = PTR(icon, "Guid");
        int flags = 0;
        if (state) {
            const char *before = missing;
            missing = NULL;
            int taken = is_set(state, &places[next]);
            // Not readable counts as neither found nor still to be found, and stays hidden.
            if (all_there(before)) flags |= HAS_STATE | (taken ? TAKEN : 0), readable++;
            else flags |= HAS_CONDITION, unreadable++;
        }
        // Not readable counts as secret: rather too little on the page than something the player has not found.
        char *secret = MEMBER(icon, "IsSecret"), *condition = MEMBER(icon, "Condition");
        if (!secret || *secret) flags |= SECRET;
        if (!condition || *(void **)condition) flags |= HAS_CONDITION;
        int shown = everything;
        for (int i = 0; i < revealed.count && i < 1000 && !shown; i++) {
            char *slot = revealed.data + i * SMALL_ENTRY;
            shown = used(slot) && same_guid(*(void **)(slot + 8), guid);
        }
        if (shown) flags |= REVEALED;
        put(out, "%s[%d,%d,%d,%d]", out->s[out->n - 1] == '[' ? "" : ",", kind, (int)lroundf(at[0]), (int)lroundf(at[1]), flags);
    }
    if (next < icons.count) return READ_MORE;
    if (unreadable && !readable) return READ_LATER; // the page would say that nothing is left
    put(out, "]");
    return READ_OK;
}

static void put_number(struct text *out, const char *name, const char *what, int32_t value, int32_t high) {
    if (sane(what, value, 0, high)) put(out, "%s\"%s\":%d", out->n ? "," : "", name, value);
}

static enum result read_ori(struct text *out) {
    void *state = player(), *bag = PTR(state, "Inventory"), *shards = PTR(state, "Shards");
    if (!bag) return READ_LATER;
    put(out, "\"save\":%d", save);
    put_number(out, "light", "ori: Spirit Light", INT(bag, "m_experience"), 10000000);
    put_number(out, "ore", "ori: ore", INT(bag, "m_ore"), 1000);
    put_number(out, "keys", "ori: keystones", INT(bag, "m_keystones"), 100);
    if (PTR(bag, "m_bindings")) {
        struct items bindings = list_of(PTR(bag, "m_bindings"));
        int32_t on[3] = {0}; // X, Y, B. 0 is the game's own number for nothing
        int known = 1;
        for (int i = 0; i < 3 && i < bindings.count; i++) {
            void *binding = object_at(bindings, i);
            if (binding) known &= sane("ori: ability on a button", on[i] = INT(binding, "m_type"), 0, 9999);
        }
        if (known) put(out, "%s\"buttons\":[%d,%d,%d]", out->n ? "," : "", on[0], on[1], on[2]);
    }
    if (!shards) return READ_OK;
    put_number(out, "slots", "ori: shard slots", INT(shards, "m_shardSlotCount"), 20);
    struct items list = list_of(PTR(shards, "m_shardsList"));
    struct { int32_t at, type, level; } worn[20];
    int count = 0;
    const char *before = missing;
    missing = NULL;
    for (int i = 0; i < list.count && i < 100 && count < 20; i++) {
        void *shard = object_at(list, i);
        int32_t at = INT(shard, "m_index"), type = BYTE(shard, "m_type"), level = INT(shard, "m_level");
        if (!shard || at == -1 || at == NONE || !BYTE(shard, "m_gained")) continue;
        if (!sane("ori: a shard's level", level, 0, 9)) continue;
        int to = count++;
        for (; to && worn[to - 1].at > at; to--) worn[to] = worn[to - 1];
        worn[to].at = at, worn[to].type = type, worn[to].level = level + 1;
    }
    if (!all_there(before)) return READ_OK; // "none worn" would be a guess
    put(out, "%s\"shards\":[", out->n ? "," : "");
    for (int i = 0; i < count; i++) put(out, "%s[%d,%d]", i ? "," : "", worn[i].type, worn[i].level);
    put(out, "]");
    return READ_OK;
}

// The English text of one of the game's messages, or null when it is put together in another way.
static void *english(void *message) {
    char *field = MEMBER2(message, "Messages", NULL, 1);
    struct items parts = list_of(field ? *(void **)field : NULL);
    void *string = parts.count ? PTR(object_at(parts, 0), "English") : NULL;
    return string && il.string_length(string) > 0 ? string : NULL;
}

#define QUESTS_PER_SLICE 8
static enum result read_quests(int first, struct text *out) {
    static int next, sent;
    void *controller = alive(STATIC(Quests, "Instance"));
    void *table = PTR(controller, "m_quests");
    if (!table) return READ_LATER;
    if (first) {
        next = sent = 0;
        put(out, "\"save\":%d,\"list\":[", save);
    }
    struct items running = table_of(table), all = list_of(PTR(controller, "Quests"));
    void *followed = PTR(controller, "m_activeQuest");
    // Without the store no quest looks under way, and an empty list would say there is none.
    if (!PTR(STATIC(States, "m_currentStateValueStore"), "m_groupMap")) return READ_LATER;
    for (int end = next + QUESTS_PER_SLICE; next < end && next < running.count; next++) {
        char *entry = running.data + next * ENTRY;
        void *quest = used(entry) ? *(void **)VALUE(entry) : NULL;
        if (!quest || sent >= 30) continue;
        struct value value = number_of(PTR(quest, "m_uberState"));
        int32_t offset = INT(quest, "m_stateOffset"), kind = INT(quest, "Type");
        if (!value.found || !sane("quests: kind", kind, 0, 2) || offset == NONE) continue;
        // The game's own rule: 1 is "under way", counted from the step this quest starts at.
        if (offset == 0 && !alive(PTR(quest, "m_chained")) ? (int32_t)value.number != 1 : value.number != (float)(offset + 1)) continue;
        void *guid = PTR(quest, "MoonGuid"), *name = NULL, *text = NULL;
        for (int i = 0; i < all.count && i < 500; i++) {
            void *written = alive(object_at(all, i));
            if (!same_guid(PTR(written, "MoonGuid"), guid)) continue;
            name = english(PTR(written, "NameMessageProvider"));
            text = english(PTR(written, "ShortDescriptionMessageProvider"));
            if (!text) text = english(PTR(written, "DescriptionMessageProvider"));
            break;
        }
        if (!name) continue;
        put(out, "%s{\"name\":\"", sent++ ? "," : "");
        put_string(out, name, 80);
        put(out, "\",\"kind\":%d", kind);
        if (text) {
            put(out, ",\"text\":\"");
            put_string(out, text, 300);
            put(out, "\"");
        }
        put(out, "%s}", quest == followed ? ",\"followed\":true" : "");
    }
    if (next < running.count) return READ_MORE;
    put(out, "]");
    return READ_OK;
}

enum result reader_read(enum topic topic, int first, struct text *out) {
    missing = NULL;
    if (first) {
        out->n = 0;
        out->full = 0;
        out->s[0] = 0;
    }
    if (topic != PLACE && doing != PLAYING) return READ_LATER;
    if ((topic == OUTLINE || topic == ROOMS || topic == ICONS) && !area_now) return READ_LATER;
    enum result result = topic == PLACE     ? read_place(out)
                         : topic == OUTLINE ? read_outline(first, out)
                         : topic == ROOMS   ? read_rooms(out)
                         : topic == ICONS   ? read_icons(first, out)
                         : topic == ORI     ? read_ori(out)
                                            : read_quests(first, out);
    if (out->full) {
        reject("a message that is too long");
        return READ_LATER;
    }
    return result;
}

enum topic reader_turn(void) {
    static const enum topic order[] = {ROOMS, ICONS, ORI, QUESTS};
    static unsigned turn, tries;
    // Nothing can be drawn without the outline. Every other turn only: if it never comes, the rest still does.
    if (area_id && rooms_of != area_id && !(tries++ & 1)) return OUTLINE;
    return order[turn++ % 4];
}
