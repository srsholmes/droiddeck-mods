#include "reader.h"

#include <stdarg.h>
#include <stdio.h>
#include <string.h>

const char *const topic_names[TOPICS] = {"now", "sheet", "tasks", "thoughts", "clothes"};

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

static void put_char(struct text *t, uint32_t c) {
    if (c == '"' || c == '\\') put(t, "\\%c", (int)c);
    else if (c < 0x20) put(t, "\\u%04x", (unsigned)c);
    else if (c < 0x80) put(t, "%c", (int)c);
    else if (c < 0x800) put(t, "%c%c", (int)(0xC0 | c >> 6), (int)(0x80 | (c & 0x3F)));
    else if (c < 0x10000) put(t, "%c%c%c", (int)(0xE0 | c >> 12), (int)(0x80 | (c >> 6 & 0x3F)), (int)(0x80 | (c & 0x3F)));
    else put(t, "%c%c%c%c", (int)(0xF0 | c >> 18), (int)(0x80 | (c >> 12 & 0x3F)), (int)(0x80 | (c >> 6 & 0x3F)), (int)(0x80 | (c & 0x3F)));
}

// A game string as JSON text without the quotes. Broken surrogate pairs become "?". The game's tables write a new line
// as the two characters \n, and some texts have tags such as <i>, which are left out. "{0}" and "{1}" become the numbers
// and names given.
struct filling {
    void *name;         // a game string, or
    char number[16];    // this
};
static void put_filled(struct text *t, void *string, int32_t max, const struct filling *fill, int fills) {
    if (!string) return;
    int32_t length = il.string_length(string);
    const uint16_t *s = il.string_chars(string);
    if (length > max) length = max;
    for (int32_t i = 0; i < length; i++) {
        uint32_t c = s[i];
        if (c >= 0xD800 && c < 0xDC00 && i + 1 < length && s[i + 1] >= 0xDC00 && s[i + 1] < 0xE000) c = 0x10000 + ((c - 0xD800) << 10) + (s[++i] - 0xDC00);
        else if (c >= 0xD800 && c < 0xE000) c = '?';
        if (c == '\\' && i + 1 < length && s[i + 1] == 'n') {
            put_char(t, '\n');
            i++;
            continue;
        }
        if (c == '<') {
            int32_t end = i + 1;
            while (end < length && end - i < 40 && s[end] != '>') end++;
            if (end < length && s[end] == '>' && end > i + 1 && (s[i + 1] == '/' || s[i + 1] == '#' || (s[i + 1] | 32) - 'a' < 26u)) {
                i = end;
                continue;
            }
        }
        if (c == '{' && i + 1 < length && s[i + 1] >= '0' && s[i + 1] < '0' + fills) {
            int32_t end = i + 2;
            while (end < length && s[end] != '}') end++;
            if (end < length) {
                const struct filling *f = &fill[s[i + 1] - '0'];
                if (f->name) put_filled(t, f->name, 60, NULL, 0);
                else put(t, "%s", f->number);
                i = end;
                continue;
            }
        }
        put_char(t, c);
    }
}
static void put_string(struct text *t, void *string, int32_t max) { put_filled(t, string, max, NULL, 0); }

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

static char *member(void *object, const char *name, struct slot *slot) {
    if (!object) return NULL;
    void *klass = il.object_get_class(object);
    if (slot->klass != klass) {
        void *field = il.class_get_field_from_name(klass, name);
        slot->klass = klass;
        slot->state = field ? 1 : 2;
        if (field) slot->at = il.field_get_offset(field);
    }
    if (slot->state == 2) {
        missing = name;
        return NULL;
    }
    return (char *)object + slot->at;
}

#define MEMBER(object, name)               \
    ({                                     \
        static struct slot slot_;          \
        member((object), (name), &slot_);  \
    })
#define PTR(object, name)                  \
    ({                                     \
        char *m_ = MEMBER(object, name);   \
        m_ ? *(void **)m_ : NULL;          \
    })
#define INT(object, name)                  \
    ({                                     \
        char *m_ = MEMBER(object, name);   \
        m_ ? *(int32_t *)m_ : NONE;        \
    })
// 1, 0, or -1 when this version does not have it
#define FLAG(object, name)                 \
    ({                                     \
        char *m_ = MEMBER(object, name);   \
        m_ ? *(uint8_t *)m_ != 0 : -1;     \
    })
#define AUTO(name) "<" name ">k__BackingField"

// C# arrays: length at 0x18, first element at 0x20.
static int32_t array_length(void *array) { return array ? *(int32_t *)((char *)array + 0x18) : 0; }
static char *array_data(void *array) { return (char *)array + 0x20; }

struct items {
    char *data; // elements, entries or slots, one after the other
    int count;  // -1: not readable in this version, which is not the same as empty
};
static struct items items_of(void *array, int32_t count) {
    if (count < 0 || count > array_length(array)) count = -1;
    return (struct items){count > 0 ? array_data(array) : NULL, count};
}
static struct items list_of(void *list) { return items_of(PTR(list, "_items"), INT(list, "_size")); }
static struct items table_of(void *table) { return items_of(PTR(table, "entries"), INT(table, "count")); }
static struct items set_of(void *set) { return items_of(PTR(set, "_slots"), INT(set, "_lastIndex")); }
static struct items array_of(void *array) { return items_of(array, array_length(array)); }
static void *object_at(struct items l, int i) { return ((void **)l.data)[i]; }

// Entries of a dictionary are {int hash, int next, key, value}, slots of a set {int hash, int next, value}.
// A hash below 0 marks a free one.
#define ENTRY 24
#define SET_SLOT 16
#define KEY(entry) ((entry) + 8)
#define VALUE(entry) ((entry) + 16)
static int used(const char *entry) { return *(const int32_t *)entry >= 0; }

// ---- the game's classes

struct holder {
    const char *space, *name;
    void *klass;
    int state; // 0 not looked up, 1 found, 2 not in this version
};
static struct holder World = {.space = "", .name = "World"}, Player = {.space = "Sunshine.Metric", .name = "PlayerCharacter"}, Clock = {.space = "", .name = "SunshineClock"},
                     Journal = {.space = "Sunshine.Journal", .name = "JournalModel"}, Worn = {.space = "Sunshine.Metric", .name = "InventoryViewData"},
                     Items = {.space = "", .name = "InventoryItemList"}, Projects = {.space = "", .name = "ThoughtCabinetProjectList"},
                     Words = {.space = "I2.Loc", .name = "LocalizationManager"}, Bonuses = {.space = "", .name = "ThoughtAlterant"};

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
// A static field, also one of the class it comes from. Nothing is there before the game has used the class itself.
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
    if (!il.class_get_static_field_data(il.field_get_parent(slot->klass))) return NULL;
    void *value = NULL;
    il.field_static_get_value(slot->klass, &value);
    return value;
}
#define STATIC(holder, name)                        \
    ({                                              \
        static struct slot slot_;                   \
        static_object(&(holder), (name), &slot_);   \
    })

// Unity objects outlive their destruction as an empty shell without its native half.
static void *alive(void *object) { return object && PTR(object, "m_CachedPtr") ? object : NULL; }

// ---- the game's words
// Every name and description is a term, such as "Skills/SKILL_NAME_LOGIC". The game keeps a dictionary from terms to
// texts for each language it has loaded, and finds a term in it as done here. None of the game's code runs.

struct term {
    uint16_t s[200];
    int n;
};
static void add_ascii(struct term *t, const char *s) {
    for (; *s && t->n < 199; s++) t->s[t->n++] = (uint8_t)*s;
}
static void add_string(struct term *t, void *string) {
    int32_t length = string ? il.string_length(string) : 0;
    const uint16_t *s = string ? il.string_chars(string) : NULL;
    for (int32_t i = 0; i < length && t->n < 199; i++) t->s[t->n++] = s[i];
}
static int same_text(void *string, const struct term *t) { return string && il.string_length(string) == t->n && !memcmp(il.string_chars(string), t->s, (size_t)t->n * 2); }

// String.GetHashCode of this runtime.
static int32_t hash_of(const struct term *t) {
    uint32_t a = 5381, b = 5381;
    for (int i = 0; i < t->n; i += 2) {
        a = a * 33 ^ t->s[i];
        if (i + 1 < t->n) b = b * 33 ^ t->s[i + 1];
    }
    return (int32_t)((a + b * 1566083941u) & 0x7FFFFFFF);
}

// The value of a term in a dictionary with text as its key and an object as its value.
static void *look_up(void *table, const struct term *t) {
    void *buckets = PTR(table, "buckets");
    struct items entries = table_of(table);
    int32_t size = array_length(buckets), hash = hash_of(t);
    if (size <= 0 || entries.count <= 0) return NULL;
    int32_t at = ((int32_t *)array_data(buckets))[hash % size];
    for (int steps = 0; at >= 0 && at < entries.count && steps < 100; steps++) {
        char *entry = entries.data + (size_t)at * ENTRY;
        if (*(int32_t *)entry == hash && same_text(*(void **)KEY(entry), t)) return *(void **)VALUE(entry);
        at = *(int32_t *)(entry + 4);
    }
    return NULL;
}

static int same_strings(void *a, void *b) {
    if (a == b) return 1;
    return a && b && il.string_length(a) == il.string_length(b) && !memcmp(il.string_chars(a), il.string_chars(b), (size_t)il.string_length(a) * 2);
}

// The text of a term, in the language given (a game string; null: English).
static void *text_in(void *language, const struct term *t) {
    static const struct term english = {.s = {'E', 'n', 'g', 'l', 'i', 's', 'h'}, .n = 7};
    struct items sources = list_of(STATIC(Words, "Sources"));
    for (int i = 0; i < sources.count && i < 400; i++) {
        void *source = object_at(sources, i);
        struct items languages = list_of(PTR(source, "mLanguages"));
        int at = 0;
        for (; at < languages.count; at++) {
            void *name = PTR(object_at(languages, at), "Name");
            if (language ? same_strings(name, language) : same_text(name, &english)) break;
        }
        if (at == languages.count) continue;
        struct items texts = array_of(PTR(look_up(PTR(source, "mDictionary"), t), "Languages"));
        void *text = at < texts.count ? object_at(texts, at) : NULL;
        if (text && il.string_length(text) > 0) return text;
    }
    return NULL;
}
static void *text_of(const struct term *t) {
    if (!t->n) return NULL;
    void *language = STATIC(Words, "mCurrentLanguage"), *text = language ? text_in(language, t) : NULL;
    return text ? text : text_in(NULL, t);
}
static void *text_of_string(void *string) {
    struct term t = {.n = 0};
    add_string(&t, string);
    return text_of(&t);
}
static void *text_of_ascii(const char *before, const char *name) {
    struct term t = {.n = 0};
    add_ascii(&t, before);
    add_ascii(&t, name);
    return text_of(&t);
}
static void *item_name(void *item) {
    struct term t = {.n = 0};
    add_ascii(&t, "Items/");
    add_string(&t, PTR(item, "listName"));
    add_ascii(&t, "/DisplayName");
    return text_of(&t);
}
static void *thought_name(void *thought) { return text_of_string(PTR(thought, "displayNameTerm")); }

// ---- where we are

enum { IN_MENU, LOADING, PLAYING };
static const char *const words[] = {"menu", "loading", "play"};
static int doing = LOADING;
static int save; // goes up when another save may be open: at the title screen, and when the player's character is another one
static void *you; // the player's character sheet

void reader_start(const struct il2cpp *functions) { il = *functions; }
const char *reader_missing(void) { return missing; }

int reader_stage(void) {
    if (!il.thread_current()) return 2; // the engine has not started on this thread yet
    missing = NULL;
    void *world = alive(STATIC(World, "singleton"));
    if (missing) reject("the game's world: this version calls it something else");
    if (!world) return 2;
    int loading = (int)((uintptr_t)STATIC(World, AUTO("IsLoadingLevel")) & 0xFF), running = FLAG(world, "_isRunning"), starting = FLAG(world, "_isStarting");
    if (missing) reject("now: whether a save is open, this version calls it something else");
    static int before = LOADING;
    doing = missing || loading ? LOADING : running == 1 ? PLAYING : starting == 1 ? LOADING : IN_MENU;
    if (doing == IN_MENU && before != IN_MENU) save++;
    before = doing;
    you = NULL;
    if (doing != PLAYING) return 3;
    static void *last;
    you = alive(PTR(world, AUTO("you")));
    if (you && you != last) {
        if (last) save++;
        last = you;
    }
    return 4;
}

// ---- topics

static void put_number(struct text *out, const char *name, const char *what, int32_t value, int32_t low, int32_t high) {
    if (sane(what, value, low, high)) put(out, ",\"%s\":%d", name, value);
}
static void put_meter(struct text *out, const char *name, const char *what, void *skill) {
    int32_t now = INT(skill, "value"), most = INT(skill, "maximumValue");
    if (sane(what, now, -99, 99) && sane(what, most, 0, 99)) put(out, ",\"%s\":[%d,%d]", name, now < 0 ? 0 : now, most);
}
static void put_time(struct text *out, void *time) {
    if (!time) return;
    put_number(out, "day", "a day", INT(time, "dayCounter"), 1, 999);
    put_number(out, "minutes", "a time of day", INT(time, "dayMinutes"), 0, 1439);
}

static enum result read_now(struct text *out) {
    put(out, "\"doing\":\"%s\",\"save\":%d", words[doing], save);
    if (doing != PLAYING) return READ_OK;
    void *clock = STATIC(Clock, "singleton"), *time = PTR(clock, "timeOverride");
    put_time(out, time ? time : PTR(clock, "time"));
    void *player = alive(STATIC(Player, AUTO("Singleton")));
    put_number(out, "money", "now: money", INT(player, "money"), 0, 100000000);
    put_number(out, "level", "now: level", INT(player, "level"), 0, 999);
    put_number(out, "points", "now: skill points", INT(player, "skillPoints"), 0, 999);
    put_meter(out, "health", "now: health", PTR(you, "endurance"));
    put_meter(out, "morale", "now: morale", PTR(you, "volition"));
    return READ_OK;
}

// In the order of src/data/skills.ts. A value is the sum of its modifiers; the game adds them up by kind.
enum { FROM_CREATION = 1, FROM_ABILITY = 2, FROM_SIGNATURE = 3, FROM_POINTS = 4, FROM_ITEM = 7, FROM_THOUGHT = 8, FROM_DRUG = 9, FROM_DAMAGE = 10 };
#define SKILLS 24
#define SKILLS_PER_SLICE 6

static void *skill_at(int i) {
    static const char *const names[SKILLS] = {"logic", "encyclopedia", "rhetoric", "drama", "conceptualization", "visualCalculus",
                                              "volition", "inlandEmpire", "empathy", "authority", "espritDeCorps", "suggestion",
                                              "endurance", "painThreshold", "physicalInstrument", "electrochemistry", "shivers", "halfLight",
                                              "handEyeCoordination", "perception", "reaction", "savoirFaire", "interfacing", "composure"};
    static struct slot slots[SKILLS];
    char *at = member(you, names[i], &slots[i]);
    return at ? *(void **)at : NULL;
}

// Modifiers of one sense only. The game counts them in "value", but not in the number on the character sheet.
static const char *part_of(int32_t skill_type) {
    static const char *const names[] = {"hearing", "sight", "smell", "taste"};
    return skill_type >= 22 && skill_type <= 25 ? names[skill_type - 22] : NULL;
}

static void put_skill(struct text *out, void *skill) {
    const char *comma = "";
    // The number the character sheet shows. It also has what counts without a shirt or with empty hands, which is no modifier.
    int32_t value = INT(skill, "valueWithoutPerceptionsSubSkills"), base = INT(skill, "calculatedAbility"), rank = INT(skill, "rankValue");
    put(out, "{");
    if (sane("sheet: a skill", value, -99, 99)) put(out, "\"value\":%d", value), comma = ",";
    if (sane("sheet: a skill's attribute", base, 0, 99)) put(out, "%s\"base\":%d", comma, base), comma = ",";
    if (sane("sheet: a skill's points", rank, 0, 99)) put(out, "%s\"rank\":%d", comma, rank), comma = ",";
    int signature = FLAG(skill, "isSignature");
    if (signature == 1) put(out, "%s\"signature\":true", comma), comma = ",";
    struct items modifiers = list_of(PTR(skill, "modifiers"));
    // All of them or none: a part that is left out would look like a sum that is wrong.
    int readable = modifiers.count >= 0;
    for (int i = 0; readable && i < modifiers.count; i++) {
        void *modifier = object_at(modifiers, i);
        readable = INT(modifier, "type") != NONE && INT(modifier, "_amount") != NONE && INT(modifier, "skillType") != NONE;
    }
    if (readable) {
        put(out, "%s\"because\":[", comma);
        comma = "";
        for (int i = 0; i < modifiers.count && i < 40; i++) {
            void *modifier = object_at(modifiers, i), *cause = PTR(modifier, "modifierCause");
            int32_t type = INT(modifier, "type"), amount = INT(modifier, "_amount");
            if (type == FROM_CREATION || type == FROM_ABILITY || type == FROM_POINTS || !amount) continue;
            if (!sane("sheet: a kind of modifier", type, 0, 11) || !sane("sheet: a modifier", amount, -99, 99)) continue;
            void *name = type == FROM_ITEM ? item_name(alive(cause)) : type == FROM_THOUGHT ? thought_name(alive(cause)) : NULL;
            const char *kind = type == FROM_ITEM ? "item" : type == FROM_THOUGHT ? "thought" : type == FROM_DRUG ? "drug" : type == FROM_DAMAGE ? "damage" : type == FROM_SIGNATURE ? "signature" : "other";
            put(out, "%s{\"amount\":%d,\"kind\":\"%s\"", comma, amount, kind);
            if (name) {
                put(out, ",\"name\":\"");
                put_string(out, name, 80);
                put(out, "\"");
            }
            const char *part = part_of(INT(modifier, "skillType"));
            if (part) put(out, ",\"part\":\"%s\"", part);
            put(out, "}");
            comma = ",";
        }
        put(out, "]");
    }
    put(out, "}");
}

static enum result read_sheet(int first, struct text *out) {
    static int next;
    if (first) {
        next = 0;
        void *attributes[] = {PTR(you, "intellect"), PTR(you, "psyche"), PTR(you, "fysique"), PTR(you, "motorics")};
        put(out, "\"save\":%d,\"attributes\":[", save);
        for (int i = 0; i < 4; i++) {
            int32_t value = INT(attributes[i], "value");
            if (sane("sheet: an attribute", value, 0, 99)) put(out, "%s%d", i ? "," : "", value);
            else put(out, "%snull", i ? "," : "");
        }
        put(out, "],\"skills\":[");
    }
    for (int end = next + SKILLS_PER_SLICE; next < end && next < SKILLS; next++) {
        if (next) put(out, ",");
        put_skill(out, skill_at(next));
    }
    if (next < SKILLS) return READ_MORE;
    put(out, "]");
    return READ_OK;
}

// The name of a task or step: the game's text for its term, or what it was given when it was made.
static void *task_name(void *task) {
    void *text = text_of_string(PTR(task, "LocalizedNameTerm"));
    return text ? text : PTR(task, AUTO("Name"));
}

#define TASKS_PER_SLICE 12
static enum result read_tasks(int first, struct text *out) {
    static int next, of, sent, unread; // unread: something is there, but not what it is called
    void *set = PTR(STATIC(Journal, "SINGLETON"), "GainedTasks");
    if (!set) return READ_LATER;
    struct items tasks = set_of(set);
    if (tasks.count < 0) return READ_LATER;
    if (first) {
        next = sent = unread = 0;
        of = tasks.count;
        put(out, "\"save\":%d,\"list\":[", save);
    } else if (of != tasks.count) return READ_LATER; // another task came in between: start over
    for (int end = next + TASKS_PER_SLICE; next < end && next < tasks.count; next++) {
        char *slot = tasks.data + (size_t)next * SET_SLOT;
        void *task = used(slot) ? *(void **)(slot + 8) : NULL;
        // The journal itself leaves out what is not visible yet. Not readable counts as not visible.
        int visible = FLAG(task, AUTO("IsVisible"));
        if (visible < 0 && task) unread++;
        if (visible != 1 || sent >= 200) continue;
        int done = FLAG(task, AUTO("IsDone")), cancelled = FLAG(task, AUTO("IsCanceled"));
        void *name = task_name(task), *id = PTR(task, AUTO("ShowVariable")), *about = text_of_string(PTR(task, "LocalizedDescriptionTerm"));
        if (!about) about = PTR(task, AUTO("Description"));
        if (!name || !id || done < 0 || cancelled < 0) {
            unread++;
            continue;
        }
        put(out, "%s{\"id\":\"", sent++ ? "," : "");
        put_string(out, id, 80);
        put(out, "\",\"name\":\"");
        put_string(out, name, 160);
        put(out, "\",\"state\":\"%s\"", cancelled ? "cancelled" : done ? "done" : "open");
        if (about && !done && !cancelled) {
            put(out, ",\"text\":\"");
            put_string(out, about, 500);
            put(out, "\"");
        }
        struct items steps = list_of(PTR(task, "GainedSubtasks"));
        // The journal's clock: on the task itself, or on a step that is still open.
        int timed = FLAG(task, AUTO("IsTimed")) == 1;
        for (int i = 0; !timed && i < steps.count; i++) {
            void *step = object_at(steps, i);
            timed = FLAG(step, AUTO("IsTimed")) == 1 && FLAG(step, AUTO("IsDone")) == 0 && FLAG(step, AUTO("IsCanceled")) == 0;
        }
        if (timed) put(out, ",\"timed\":true");
        put_time(out, PTR(task, AUTO("AquisitionTime")));
        const char *comma = "";
        for (int i = 0; i < steps.count && i < 30; i++) {
            void *step = object_at(steps, i), *words_ = NULL;
            int over = FLAG(step, AUTO("IsDone")), dropped = FLAG(step, AUTO("IsCanceled"));
            if (!step || over < 0 || dropped < 0 || FLAG(step, AUTO("IsVisible")) != 1 || !(words_ = task_name(step))) continue;
            put(out, "%s{\"name\":\"", *comma ? comma : ",\"steps\":[");
            put_string(out, words_, 160);
            put(out, "\",\"done\":%s}", over || dropped ? "true" : "false");
            comma = ",";
        }
        put(out, "%s}", *comma ? "]" : "");
    }
    if (next < tasks.count) return READ_MORE;
    if (!sent && unread) return READ_LATER; // "none" would be a guess
    put(out, "]");
    return READ_OK;
}

// ---- what a thought or a piece of clothing does, a line each, put together as the game does it

static void *attribute_name(int32_t type) {
    static const char *const names[] = {NULL, "INT", "PSY", "FYS", "MOT"};
    return type > 0 && type < 5 ? text_of_ascii("Abilities/ABILITY_NAME_", names[type]) : NULL;
}
static void *skill_name(int32_t type) {
    // As the game numbers them. Four of them are parts of Perception and one was never used.
    static const char *const names[] = {NULL, "LOGIC", "ENCYCLOPEDIA", "RHETORIC", "DRAMA", "CONCEPTUALIZATION", "VISUAL_CALCULUS", "VOLITION", "INLAND_EMPIRE", "EMPATHY", "AUTHORITY",
                                        "SUGGESTION", "ESPRIT_DE_CORPS", "PHYSICAL_INSTRUMENT", "ELECTROCHEMISTRY", "ENDURANCE", "CONVALESCENCE", "HALF_LIGHT", "PAIN_THRESHOLD", "SHIVERS",
                                        "HE_COORDINATION", "PERCEPTION", "HEARING", "SIGHT", "SMELL", "TASTE", "REACTION", "SAVOIR_FAIRE", "INTERFACING", "COMPOSURE"};
    return type > 0 && type < 30 ? text_of_ascii("Skills/SKILL_NAME_", names[type]) : NULL;
}

static struct filling number_of(int32_t value, int with_sign) {
    struct filling f = {.name = NULL};
    snprintf(f.number, sizeof f.number, with_sign ? "%+d" : "%d", value);
    return f;
}

#define ALL_SKILLS 30 // the number after the last skill, with an attribute: all of its skills

// Writes what the effect does. Kinds that are left out are bookkeeping of the game, or happen once.
static void put_effect(struct text *out, void *effect) {
    int32_t kind = INT(effect, "effect"), amount = INT(effect, "parameter");
    void *skill = skill_name(INT(effect, "skillType")), *attribute = attribute_name(INT(effect, "abilityType"));
    struct filling fill[4] = {number_of(amount, 0)};
    const char *term = NULL;
    void *ready = NULL; // a line the game has as a whole
    if (amount == NONE) return;
    switch (kind) {
    case 1:
    case 2: {
        void *name = kind == 1 ? attribute : skill;
        if (!name || !amount) return;
        put(out, "%+d ", amount);
        put_string(out, name, 60);
        return;
    }
    case 6: term = "EFFECT_THC_ORB_MONEY"; break;
    case 7: // the effect itself says 0: how much an orb gives is the same for every thought
        amount = (int32_t)(uintptr_t)STATIC(Bonuses, "ORB_XP_AMOUNT");
        if (amount <= 0) return;
        fill[0] = number_of(amount, 0);
        term = "EFFECT_THC_ORB_XP";
        break;
    case 8: term = "EFFECT_THC_CRIT_RANGE_EXPAND"; break;
    case 9: term = "EFFECT_THC_RED_CHECKS_FAIL"; break;
    case 10:
    case 11:
        if (!skill) return;
        fill[0].name = skill;
        snprintf(fill[1].number, sizeof fill[1].number, "%s", amount < 0 ? "-" : "+");
        fill[1].name = NULL;
        fill[2] = number_of(amount < 0 ? -amount : amount, 0);
        fill[3].name = text_of_ascii(kind == 10 ? "EFFECT_MALE_WORD" : "EFFECT_FEMALE_WORD", "");
        if (!fill[3].name) return;
        term = "EFFECT_TARGET_AGAINST";
        break;
    case 12: { // towards your partner; the game puts this line together from its parts too
        void *towards = text_of_ascii("EFFECT_TOWARDS_WORD", ""), *partner = text_of_ascii("Actors/0x0100000000000445/Name", "");
        if (!skill || !towards || !partner) return;
        put(out, "%+d ", amount);
        put_string(out, skill, 60);
        put(out, " ");
        put_string(out, towards, 60);
        put(out, " ");
        put_string(out, partner, 60);
        return;
    }
    case 13:
        fill[0].name = skill ? skill : attribute;
        term = fill[0].name ? "EFFECT_ALL_WHITE_CHECKS_UNLOCKED_FORMAT" : "EFFECT_ALL_WHITE_CHECKS_UNLOCKED";
        break;
    case 14: term = "EFFECT_MOUTH_SLOT"; break;
    case 15: ready = text_of_string(PTR(effect, "stringParameterTerm")); break;
    case 16: { // how far skills can be raised: one, those of an attribute, or all
        int32_t of_skill = INT(effect, "skillType"), of_attribute = INT(effect, "abilityType");
        fill[0].name = of_attribute > 0 ? attribute : skill;
        fill[1] = number_of(amount, 0);
        if ((of_attribute > 0 || of_skill > 0) && !fill[0].name) return;
        term = of_attribute > 0 ? of_skill == ALL_SKILLS ? "EFFECT_MAX_LEARNING_CAP_ALL_RAISED" : "EFFECT_MAX_LEARNING_CAP_ALL_SET"
               : of_skill > 0   ? "EFFECT_MAX_LEARNING_CAP_FOR_RAISED"
                                : "EFFECT_MAX_LEARNING_CAP_RAISED";
        break;
    }
    case 17: term = "EFFECT_COMMUNISM_XP_BONUS"; break;
    case 18:
    case 19:
        if (!skill) return;
        fill[0].name = skill;
        snprintf(fill[1].number, sizeof fill[1].number, "%s", amount < 0 ? "-" : "+");
        fill[1].name = NULL;
        fill[2] = number_of(amount < 0 ? -amount : amount, 0);
        term = kind == 18 ? "EFFECT_SKILL_BONUS_WITHOUT_SHIRT" : "EFFECT_SKILL_BONUS_WHEN_UNARMED";
        break;
    case 20:
        if (!skill) return;
        fill[0].name = skill;
        term = "EFFECT_PASSIVES_SUCCEED";
        break;
    case 21: term = "EFFECT_DRUGS_ARE_BAD_MKAY"; break;
    case 22:
        if (!attribute) return;
        fill[0] = number_of(amount, 1);
        fill[1].name = attribute;
        term = "EFFECT_PASSIVE_TARGET_MODIFIER";
        break;
    case 23: term = "EFFECT_XP_REWARD"; break;
    case 25: term = "EFFECT_FIND_BETTER_ITEMS"; break;
    case 26:
        ready = text_of_string(PTR(effect, "stringParameterTerm"));
        term = "EFFECT_REPUTATION_BONUS";
        break;
    case 27:
        fill[0] = number_of(amount - 100, 0);
        term = "EFFECT_MODIFY_CAMERA_MAX_ZOOM_LIMIT";
        break;
    default: return;
    }
    if (ready) put_string(out, ready, 160);
    else if (term) put_filled(out, text_of_ascii(term, ""), 160, fill, 4);
}

static void put_effects(struct text *out, void *array) {
    struct items effects = array_of(array);
    if (!array) return;
    put(out, ",\"effects\":[");
    const char *comma = "";
    for (int i = 0; i < effects.count && i < 16; i++) {
        void *effect = alive(object_at(effects, i));
        if (!effect) continue;
        size_t before = out->n;
        put(out, "%s\"", comma);
        size_t start = out->n;
        put_effect(out, effect);
        void *quip = text_of_string(PTR(effect, "quipLineTerm"));
        if (quip) {
            if (out->n > start) put(out, ": ");
            put_string(out, quip, 160);
        }
        if (out->n == start && !out->full) { // nothing to say about it
            out->n = before;
            out->s[before] = 0;
            continue;
        }
        put(out, "\"");
        comma = ",";
    }
    put(out, "]");
}

#define THOUGHTS_PER_SLICE 12
static enum result read_thoughts(int first, struct text *out) {
    // As the game numbers them: 0 not found yet, 5 forgotten
    static const char *const states[] = {NULL, "known", "cooking", "ready", "fixed", NULL};
    static int next, sent, unread;
    struct items projects = array_of(PTR(alive(STATIC(Projects, "singleton")), "projects"));
    if (projects.count <= 0) return READ_LATER;
    if (first) {
        next = sent = unread = 0;
        put(out, "\"save\":%d,\"list\":[", save);
    }
    for (int end = next + THOUGHTS_PER_SLICE; next < end && next < projects.count; next++) {
        void *entry = object_at(projects, next), *thought = alive(PTR(entry, "project")), *id = PTR(entry, "name");
        int32_t state = INT(thought, "_state");
        if (!thought || !id) continue;
        int known = sane("thoughts: state", state, 0, 5);
        if (known && !states[state]) continue;
        void *name = known ? thought_name(thought) : NULL;
        if (!name) {
            unread++;
            continue;
        }
        put(out, "%s{\"id\":\"", sent++ ? "," : "");
        put_string(out, id, 80);
        put(out, "\",\"name\":\"");
        put_string(out, name, 100);
        put(out, "\",\"state\":\"%s\"", states[state]);
        if (state == 2) put_number(out, "left", "thoughts: time left", INT(thought, "researchTimeLeft"), 0, 100000);
        if (state == 1 || state == 2) put_number(out, "total", "thoughts: time", INT(thought, "researchTime"), 0, 100000);
        put_effects(out, state == 4 ? PTR(thought, "completionEffects") : PTR(thought, "researchEffects"));
        put(out, "}");
    }
    if (next < projects.count) return READ_MORE;
    if (!sent && unread) return READ_LATER; // "none" would be a guess
    put(out, "]");
    return READ_OK;
}

#define SLOTS 12
#define SLOTS_PER_SLICE 4
static enum result read_clothes(int first, struct text *out) {
    // The game's numbers for the places something can be worn at or held in
    static const char *const names[SLOTS] = {"ARMOR", "COAT", "GLASSES", "GLOVES", "HAT", "JACKET", "NECK", "PANTS", "SHIRT", "SHOES", "HELDLEFT", "HELDRIGHT"};
    static int next, sent, unread;
    void *equipment = PTR(STATIC(Worn, "Singleton"), "equipment"), *known = PTR(alive(STATIC(Items, "singleton")), "string2item");
    struct items places = table_of(equipment);
    if (!equipment || !known || places.count < 0) return READ_LATER;
    if (first) {
        next = sent = unread = 0;
        put(out, "\"save\":%d,\"list\":[", save);
    }
    for (int end = next + SLOTS_PER_SLICE; next < end && next < places.count; next++) {
        char *entry = places.data + (size_t)next * ENTRY;
        int32_t at = *(int32_t *)KEY(entry);
        void *id = used(entry) ? *(void **)VALUE(entry) : NULL;
        if (!id || !il.string_length(id) || at < 0 || at >= SLOTS) continue;
        struct term t = {.n = 0};
        add_string(&t, id);
        void *item = alive(look_up(known, &t)), *name = item_name(item);
        if (!name) {
            unread++;
            continue;
        }
        put(out, "%s{\"slot\":\"%s\",\"id\":\"", sent++ ? "," : "", names[at]);
        put_string(out, id, 80);
        put(out, "\",\"name\":\"");
        put_string(out, name, 100);
        put(out, "\"");
        put_effects(out, PTR(item, "equipEffects"));
        put(out, "}");
    }
    if (next < places.count) return READ_MORE;
    if (!sent && unread) return READ_LATER; // "none" would be a guess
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
    if (topic != NOW && !you) return READ_LATER;
    enum result result = topic == NOW        ? read_now(out)
                         : topic == SHEET    ? read_sheet(first, out)
                         : topic == TASKS    ? read_tasks(first, out)
                         : topic == THOUGHTS ? read_thoughts(first, out)
                                             : read_clothes(first, out);
    if (out->full) {
        reject("a message that is too long");
        return READ_LATER;
    }
    return result;
}

enum topic reader_turn(void) {
    static unsigned turn;
    return (enum topic)(SHEET + turn++ % (TOPICS - SHEET));
}
