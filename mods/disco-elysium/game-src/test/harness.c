// A made-up game in memory, with the classes and field names of the real one, so that reader.c runs on a Mac or Linux.
// Prints one line per finished reading: <topic> <result> <missing name> <body>, then what was rejected.
//   harness <situation>: play, menu, loading, starting, french (another language, with a gap), empty (nothing gained yet),
//                        othersave (back to the title, then another character), sameplace (another save without the title),
//                        grows (a task comes in while the list is read), odd (values out of range),
//                        renamed (names this version lacks), inside (the same within its lists), notext (no language loaded)
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../reader.h"

struct field {
    const char *name;
    size_t at;
    int fixed; // a static field: "at" is its place in `statics`
};
struct klass {
    const char *space, *name;
    struct field fields[32];
    void *statics[4];
};
static const char *situation;
static int is(const char *s) { return !strcmp(situation, s); }

#define AUTO(name) "<" name ">k__BackingField"
#define UNITY {"m_CachedPtr", 0x10}
#define CLASS(id, space, ...) static struct klass id = {space, #id, {__VA_ARGS__}, {0}}
// Classes found by name
CLASS(World, "", UNITY, {"singleton", 0, 1}, {AUTO("IsLoadingLevel"), 1, 1}, {"_isRunning", 0x18}, {"_isStarting", 0x19}, {AUTO("you"), 0x48});
CLASS(PlayerCharacter, "Sunshine.Metric", UNITY, {AUTO("Singleton"), 0, 1}, {"level", 0x1C}, {"skillPoints", 0x20}, {"money", 0x28});
CLASS(SunshineClock, "", {"singleton", 0, 1}, {"time", 0x18}, {"timeOverride", 0x20});
CLASS(JournalModel, "Sunshine.Journal", {"SINGLETON", 0, 1}, {"GainedTasks", 0x28});
CLASS(InventoryViewData, "Sunshine.Metric", {"Singleton", 0, 1}, {"equipment", 0x38});
CLASS(InventoryItemList, "", UNITY, {"singleton", 0, 1}, {"string2item", 0x20});
CLASS(ThoughtCabinetProjectList, "", UNITY, {"singleton", 0, 1}, {"projects", 0x18});
CLASS(ThoughtAlterant, "", {"ORB_XP_AMOUNT", 0, 1});
CLASS(LocalizationManager, "I2.Loc", {"mCurrentLanguage", 0, 1}, {"Sources", 1, 1});
// The rest is only reached through objects.
CLASS(CharacterSheet, "x", UNITY, {"intellect", 0x18}, {"psyche", 0x20}, {"fysique", 0x28}, {"motorics", 0x30}, {"logic", 0x38}, {"encyclopedia", 0x40}, {"rhetoric", 0x48}, {"drama", 0x50},
      {"conceptualization", 0x58}, {"visualCalculus", 0x60}, {"volition", 0x68}, {"inlandEmpire", 0x70}, {"empathy", 0x78}, {"authority", 0x80}, {"suggestion", 0x88}, {"espritDeCorps", 0x90},
      {"physicalInstrument", 0x98}, {"electrochemistry", 0xA0}, {"endurance", 0xA8}, {"halfLight", 0xB0}, {"painThreshold", 0xB8}, {"shivers", 0xC0}, {"handEyeCoordination", 0xC8},
      {"perception", 0xD0}, {"reaction", 0xD8}, {"savoirFaire", 0xE0}, {"interfacing", 0xE8}, {"composure", 0xF0});
CLASS(Ability, "x", {"value", 0x14});
CLASS(Skill, "x", {"value", 0x14}, {"valueWithoutPerceptionsSubSkills", 0x18}, {"maximumValue", 0x2C}, {"calculatedAbility", 0x30}, {"rankValue", 0x34}, {"isSignature", 0x39}, {"modifiers", 0x40});
CLASS(Modifier, "x", {"type", 0x10}, {"skillType", 0x14}, {"_amount", 0x18}, {"modifierCause", 0x28});
CLASS(Time, "x", {"dayMinutes", 0x10}, {"dayCounter", 0x14});
CLASS(Item, "x", UNITY, {"listName", 0x18}, {"equipEffects", 0x38});
CLASS(Thought, "x", UNITY, {"researchTimeLeft", 0x1C}, {"researchTime", 0x20}, {"researchEffects", 0x28}, {"completionEffects", 0x30}, {"displayNameTerm", 0x48}, {"_state", 0x60});
CLASS(ThoughtListItem, "x", {"name", 0x10}, {"project", 0x18});
CLASS(Effect, "x", UNITY, {"effect", 0x18}, {"abilityType", 0x20}, {"skillType", 0x24}, {"parameter", 0x28}, {"stringParameterTerm", 0x38}, {"quipLineTerm", 0x48});
CLASS(Task, "x", {AUTO("Name"), 0x10}, {AUTO("Description"), 0x18}, {AUTO("ShowVariable"), 0x20}, {AUTO("AquisitionTime"), 0x40}, {"LocalizedNameTerm", 0x50}, {"LocalizedDescriptionTerm", 0x58},
      {AUTO("IsVisible"), 0x60}, {AUTO("IsDone"), 0x61}, {AUTO("IsCanceled"), 0x62}, {AUTO("IsTimed"), 0x63}, {"GainedSubtasks", 0x70});
CLASS(Source, "x", {"mDictionary", 0x30}, {"mLanguages", 0x48});
CLASS(Language, "x", {"Name", 0x10});
CLASS(TermData, "x", {"Languages", 0x28});
CLASS(List, "x", {"_items", 0x10}, {"_size", 0x18});
CLASS(Table, "x", {"buckets", 0x10}, {"entries", 0x18}, {"count", 0x20});
CLASS(HashSet, "x", {"_slots", 0x18}, {"_lastIndex", 0x24});
CLASS(Array, "x", {0});
CLASS(String, "x", {0});

static void set(void *object, size_t at, void *value) { *(void **)((char *)object + at) = value; }
static void num(void *object, size_t at, int value) { *(int *)((char *)object + at) = value; }
static void flag(void *object, size_t at, int value) { ((char *)object)[at] = (char)value; }
static void *make(struct klass *k) {
    void *object = calloc(1, 0x120);
    set(object, 0, k);
    for (int i = 0; i < 32 && k->fields[i].name; i++)
        if (!strcmp(k->fields[i].name, "m_CachedPtr")) set(object, 0x10, object);
    return object;
}
static void *array(int count, size_t size) {
    char *a = calloc(1, 0x20 + (size_t)count * size);
    set(a, 0, &Array);
    num(a, 0x18, count);
    return a;
}
static void *array_with(int n, void **values) {
    char *a = array(n, 8);
    memcpy(a + 0x20, values, (size_t)n * 8);
    return a;
}
static void *list(int n, void **values) {
    void *l = make(&List);
    char *a = array(n + 3, 8); // the game's lists have room to grow too
    if (n) memcpy(a + 0x20, values, (size_t)n * 8);
    set(l, 0x10, a);
    num(l, 0x18, n);
    return l;
}
#define COUNT(...) (int)(sizeof((void *[]){__VA_ARGS__}) / 8)
#define LIST(...) list(COUNT(__VA_ARGS__), (void *[]){__VA_ARGS__})
#define ARRAY(...) array_with(COUNT(__VA_ARGS__), (void *[]){__VA_ARGS__})
static void *text(const char *s) {
    void *t = calloc(1, 0x18 + 2 * strlen(s));
    set(t, 0, &String);
    num(t, 0x10, (int)strlen(s));
    for (int i = 0; s[i]; i++) ((uint16_t *)((char *)t + 0x14))[i] = (uint8_t)s[i]; // Latin-1
    return t;
}

// A dictionary as the game's runtime keeps it, with few buckets, so that keys share them.
#define BUCKETS 7
static int hash_text(const char *s) {
    unsigned a = 5381, b = 5381;
    for (; *s; s++) {
        a = (a << 5) + a ^ (uint8_t)*s;
        if (!*++s) break;
        b = (b << 5) + b ^ (uint8_t)*s;
    }
    return (int)((a + b * 1566083941u) & 0x7FFFFFFF);
}
static void *table(void) {
    void *t = make(&Table);
    char *buckets = array(BUCKETS, 4);
    memset(buckets + 0x20, -1, BUCKETS * 4);
    set(t, 0x10, buckets);
    set(t, 0x18, array(200, 24));
    return t;
}
static char *entry(void *t, int hash) {
    int used = *(int *)((char *)t + 0x20), *bucket = (int *)(*(char **)((char *)t + 0x10) + 0x20) + hash % BUCKETS;
    char *e = *(char **)((char *)t + 0x18) + 0x20 + used * 24;
    num(e, 0, hash), num(e, 4, *bucket);
    *bucket = used;
    num(t, 0x20, used + 1);
    return e;
}
static void add(void *t, const char *key, void *value) {
    char *e = entry(t, hash_text(key));
    set(e, 8, text(key)), set(e, 16, value);
}

static void say(void *source, const char *term, const char *words) {
    void *data = make(&TermData);
    set(data, 0x28, ARRAY(text(words)));
    add(*(void **)((char *)source + 0x30), term, data);
}
static void *source(const char *language) {
    void *s = make(&Source), *l = make(&Language);
    set(l, 0x10, text(language));
    set(s, 0x48, LIST(l));
    set(s, 0x30, table());
    return s;
}

static void *modifier(int type, int amount, void *cause) {
    void *m = make(&Modifier);
    num(m, 0x10, type), num(m, 0x18, amount), set(m, 0x28, cause);
    return m;
}
static void *skill(int base, int rank, int more) {
    void *s = make(&Skill);
    num(s, 0x14, base + rank + more), num(s, 0x18, base + rank + more), num(s, 0x2C, base + rank + more), num(s, 0x30, base), num(s, 0x34, rank);
    set(s, 0x40, LIST(modifier(2, 0, NULL), modifier(4, rank, NULL)));
    return s;
}
static void *effect(int kind, int ability, int skill_, int amount, const char *quip) {
    void *e = make(&Effect);
    num(e, 0x18, kind), num(e, 0x20, ability), num(e, 0x24, skill_), num(e, 0x28, amount);
    if (quip) set(e, 0x48, text(quip));
    return e;
}
static void *effect_with(int kind, const char *term, int amount) {
    void *e = effect(kind, 0, 0, amount, NULL);
    set(e, 0x38, text(term));
    return e;
}
static void *item(const char *id, void *effects) {
    void *i = make(&Item);
    set(i, 0x18, text(id)), set(i, 0x38, effects);
    return i;
}
static void *thought(const char *id, int state, int left, int total, void *research, void *done) {
    void *t = make(&Thought), *in_list = make(&ThoughtListItem);
    char term[80];
    snprintf(term, sizeof term, "Thoughts/%s/DisplayName", id);
    num(t, 0x1C, left), num(t, 0x20, total), num(t, 0x60, state), set(t, 0x28, research), set(t, 0x30, done), set(t, 0x48, text(term));
    set(in_list, 0x10, text(id)), set(in_list, 0x18, t);
    return in_list;
}
static void *when(int day, int minutes) {
    void *t = make(&Time);
    num(t, 0x10, minutes), num(t, 0x14, day);
    return t;
}
static void *task(const char *id, const char *term, const char *name, int visible, int done, int cancelled, void *time, void *steps) {
    void *t = make(&Task);
    set(t, 0x10, name ? text(name) : NULL), set(t, 0x20, text(id)), set(t, 0x40, time), set(t, 0x50, term ? text(term) : NULL), set(t, 0x70, steps);
    flag(t, 0x60, visible), flag(t, 0x61, done), flag(t, 0x62, cancelled);
    return t;
}

static void *world, *tasks;
static void gain(void *t) {
    int used = *(int *)((char *)tasks + 0x24);
    char *slot = *(char **)((char *)tasks + 0x18) + 0x20 + used * 16;
    num(slot, 0, 1), set(slot, 8, t);
    num(tasks, 0x24, used + 1);
}

static void *character(int logic) {
    void *you = make(&CharacterSheet), *hat = NULL, *idea = NULL;
    for (int i = 0; i < 4; i++) {
        void *a = make(&Ability);
        num(a, 0x14, is("odd") && i == 2 ? 1000 : i + 1);
        set(you, 0x18 + (size_t)i * 8, a);
    }
    for (int i = 0; i < 24; i++) set(you, 0x38 + (size_t)i * 8, skill(1 + i / 6, i % 3, 0));
    hat = item("hat_test", NULL);
    idea = *(void **)((char *)thought("idea", 4, 0, 0, NULL, NULL) + 0x18);
    void *first = skill(logic, 1, 0);
    num(first, 0x14, logic + 1 + 2 - 1 - 1), num(first, 0x18, logic + 1 + 2 - 1 - 1);
    flag(first, 0x39, 1);
    set(first, 0x40, LIST(modifier(2, 0, NULL), modifier(4, 1, NULL), modifier(7, 2, hat), modifier(8, -1, idea), modifier(9, -1, NULL), modifier(3, 0, NULL)));
    set(you, 0x38, first);
    void *endurance = *(void **)((char *)you + 0xA8), *volition = *(void **)((char *)you + 0x68);
    num(endurance, 0x14, is("odd") ? -2 : 2), num(endurance, 0x2C, 4);
    // As the game adds them up: a bonus of one sense is only in "value", one for empty hands only in the sheet's number.
    void *perception = *(void **)((char *)you + 0xD0), *reaction = *(void **)((char *)you + 0xD8), *sight = modifier(8, 3, idea);
    num(sight, 0x14, 23), set(perception, 0x40, LIST(modifier(2, 0, NULL), modifier(4, 1, NULL), sight)), num(perception, 0x14, 8);
    num(reaction, 0x18, 8);
    num(volition, 0x14, 3), num(volition, 0x2C, 3);
    set(volition, 0x40, LIST(modifier(2, 0, NULL), modifier(3, 1, NULL), modifier(10, -2, NULL), modifier(5, 1, NULL)));
    return you;
}

static void build(void) {
    world = make(&World);
    World.statics[0] = world;
    World.statics[1] = (void *)(uintptr_t)is("loading");
    flag(world, 0x18, !is("menu") && !is("starting")), flag(world, 0x19, !is("menu"));
    set(world, 0x48, character(3)); // there on the title screen too

    void *player = make(&PlayerCharacter), *clock = make(&SunshineClock), *model = make(&JournalModel), *worn = make(&InventoryViewData), *items = make(&InventoryItemList),
         *projects = make(&ThoughtCabinetProjectList);
    PlayerCharacter.statics[0] = player, SunshineClock.statics[0] = clock, JournalModel.statics[0] = model, InventoryViewData.statics[0] = worn, InventoryItemList.statics[0] = items;
    ThoughtCabinetProjectList.statics[0] = projects;
    num(player, 0x1C, 4), num(player, 0x20, 1), num(player, 0x28, is("odd") ? -5 : 1240);
    set(clock, 0x18, when(2, is("odd") ? 5000 : 1307));

    void *english = source("English"), *talk = source("English"), *french = source("French");
    LocalizationManager.statics[0] = text(is("french") ? "French" : "English");
    LocalizationManager.statics[1] = is("notext") ? LIST() : LIST(talk, french, english);
    say(english, "Items/hat_test/DisplayName", "Hat \"Test\"");
    say(english, "Items/coat_test/DisplayName", "Coat");
    say(english, "Thoughts/idea/DisplayName", "An Idea");
    say(english, "Thoughts/new/DisplayName", "New One");
    say(english, "Thoughts/slow/DisplayName", "Slow One");
    say(english, "Thoughts/idea/Completion/quip", "It is \xE9lan");
    say(english, "Skills/SKILL_NAME_LOGIC", "Logic");
    say(english, "Skills/SKILL_NAME_HE_COORDINATION", "Hand/Eye Coordination");
    say(english, "Abilities/ABILITY_NAME_PSY", "Psyche");
    say(english, "EFFECT_SKILL_BONUS_WHEN_UNARMED", "{0} with free hands: {1}{2}");
    say(english, "EFFECT_PASSIVE_TARGET_MODIFIER", "{1} asks {0} of you");
    say(english, "EFFECT_THC_ORB_XP", "+{0} for <i>each</i> lamp");
    say(english, "EFFECT_MAX_LEARNING_CAP_ALL_RAISED", "{0} can go {1} higher");
    say(english, "EFFECT_MAX_LEARNING_CAP_ALL_SET", "{0} can go up to {1}");
    say(english, "EFFECT_MAX_LEARNING_CAP_FOR_RAISED", "{0} alone can go up to {1}");
    say(english, "EFFECT_MAX_LEARNING_CAP_RAISED", "Everything can go up to {1}");
    say(english, "EFFECT_ALL_WHITE_CHECKS_UNLOCKED", "Try all again");
    say(english, "EFFECT_ALL_WHITE_CHECKS_UNLOCKED_FORMAT", "Try all of {0} again");
    say(english, "EFFECT_TARGET_AGAINST", "{1}{2} {0} with a {3}");
    say(english, "EFFECT_MALE_WORD", "king");
    say(english, "EFFECT_FEMALE_WORD", "queen");
    say(english, "EFFECT_TOWARDS_WORD", "for");
    say(english, "Actors/0x0100000000000445/Name", "A Friend");
    say(english, "EFFECT_REPUTATION_BONUS", "{0} more fame");
    say(english, "EFFECT_MODIFY_CAMERA_MAX_ZOOM_LIMIT", "See {0}% further");
    say(english, "Thoughts/many/tip", "Tea gives +2");
    say(english, "Task/door", "Open the door\\nor not");
    say(french, "Items/hat_test/DisplayName", "Chapeau");
    say(french, "Skills/SKILL_NAME_LOGIC", "Logique");
    say(french, "Items/coat_test/DisplayName", ""); // a gap: English steps in

    tasks = make(&HashSet);
    set(tasks, 0x18, array(100, 16)), set(model, 0x28, tasks);
    void *equipment = table();
    set(worn, 0x38, equipment);
    set(items, 0x20, table());
    void *strings = *(void **)((char *)items + 0x20);
    ThoughtAlterant.statics[0] = (void *)(uintptr_t)1;
    add(strings, "hat_test", item("hat_test", ARRAY(effect(2, 0, 1, 1, NULL), effect(19, 0, 20, -2, NULL), effect(3, 0, 0, 0, NULL))));
    add(strings, "coat_test", item("coat_test", ARRAY()));
    if (is("empty")) {
        set(projects, 0x18, ARRAY(thought("new", 0, 60, 60, NULL, NULL)));
        return;
    }
    char *e = entry(equipment, 4);
    num(e, 8, 4), set(e, 16, text("hat_test"));
    e = entry(equipment, 1);
    num(e, 8, 1), set(e, 16, text("coat_test"));
    e = entry(equipment, 7);
    num(e, 8, 7), set(e, 16, text("")); // nothing worn there
    e = entry(equipment, 9);
    num(e, 8, 9), set(e, 16, text("not_in_the_list"));

    say(english, "Thoughts/many/DisplayName", "Many");
    void *many = ARRAY(effect(16, 2, 30, 1, NULL), effect(16, 2, 0, 7, NULL), effect(16, 0, 1, 6, NULL), effect(16, 0, 0, 5, NULL), effect(13, 0, 0, 0, NULL), effect(13, 0, 1, 0, NULL),
                       effect(10, 0, 1, -2, NULL), effect(11, 0, 1, 2, NULL), effect(12, 0, 1, 1, NULL), effect_with(15, "Thoughts/many/tip", 0), effect_with(15, "", 0), effect_with(26, "", 3), effect(27, 0, 0, 125, NULL));
    set(projects, 0x18,
        ARRAY(thought("new", 1, 60, 60, ARRAY(effect(22, 2, 0, -1, NULL)), NULL), thought("hidden", 0, 60, 60, NULL, NULL),
              thought("slow", 2, 45, 120, ARRAY(effect(7, 0, 0, 0, NULL)), ARRAY(effect(1, 2, 0, 1, NULL))),
              thought("idea", is("odd") ? 77 : 4, 0, 60, NULL, ARRAY(effect(1, 2, 0, -1, "Thoughts/idea/Completion/quip"), effect(24, 0, 0, 0, NULL))), thought("gone", 5, 0, 60, NULL, NULL),
              thought("many", 4, 0, 60, NULL, many)));

    char *freed = *(char **)((char *)tasks + 0x18) + 0x20;
    num(freed, 0, -1), set(freed, 8, (void *)8), num(tasks, 0x24, 1); // its pointer must never be followed
    void *step[] = {task("TASK.door_key", NULL, "Find the key", 1, 1, 0, NULL, NULL), task("TASK.door_secret", NULL, "Nobody knows", 0, 0, 0, NULL, NULL), task("TASK.door_axe", NULL, "Find an axe", 1, 0, 0, NULL, NULL)};
    gain(task("TASK.door", "Task/door", "The door", 1, 0, 0, when(1, 480), list(3, step)));
    flag(*(void **)(freed + 16 + 8), 0x63, 1);
    gain(task("TASK.done", NULL, "Get up", 1, 1, 0, when(1, 500), LIST()));
    gain(task("TASK.never", NULL, "Phone home", 1, 0, 1, when(1, 510), LIST()));
    gain(task("TASK.unseen", NULL, "Not shown yet", 0, 0, 0, when(1, 520), LIST()));
    for (int i = 0; i < 20; i++) {
        char id[24];
        snprintf(id, sizeof id, "TASK.more_%d", i);
        // The first four have one step that will not wait: open, done, cancelled, and an open one that does wait
        void *only = task("TASK.step", NULL, "Step", 1, i == 1, i == 2, NULL, NULL);
        flag(only, 0x63, i < 3);
        gain(task(id, NULL, "More", 1, 0, 0, when(2, 600 + i), i < 4 ? LIST(only) : LIST()));
    }
}

// ---- the il2cpp functions reader.c calls

static struct klass *const known[] = {&World, &PlayerCharacter, &SunshineClock, &JournalModel, &InventoryViewData, &InventoryItemList, &ThoughtCabinetProjectList, &ThoughtAlterant, &LocalizationManager};
#define KNOWN (sizeof known / sizeof *known)
static int image;
static void *domain_get(void) { return &image; }
static void **assemblies(void *domain, size_t *count) {
    static void *all[2];
    all[0] = (char *)domain + 1, all[1] = domain;
    *count = 2;
    return all;
}
static void *image_of(void *assembly) { return assembly; }
static void *class_named(void *i, const char *space, const char *name) {
    if (i != &image || (is("renamed") && !strcmp(name, "InventoryItemList"))) return NULL;
    for (size_t k = 0; k < KNOWN; k++)
        if (!strcmp(known[k]->name, name) && !strcmp(known[k]->space, space)) return known[k];
    return NULL;
}
static void *field_named(void *klass, const char *name) {
    if (is("inside") && (!strcmp(name, "_lastIndex") || !strcmp(name, "entries") || !strcmp(name, "type"))) return NULL;
    if (is("renamed") && (!strcmp(name, "money") || !strcmp(name, "GainedTasks") || !strcmp(name, "_state") || !strcmp(name, "modifiers"))) return NULL;
    struct klass *k = klass;
    for (int i = 0; i < 32 && k->fields[i].name; i++)
        if (!strcmp(k->fields[i].name, name)) return &k->fields[i];
    return NULL;
}
static void *field_parent(void *field) {
    for (size_t k = 0; k < KNOWN; k++)
        if ((struct field *)field >= known[k]->fields && (struct field *)field < known[k]->fields + 32) return known[k];
    return NULL;
}
static void *static_data(void *klass) { return ((struct klass *)klass)->statics; }
static size_t field_offset(void *field) { return ((struct field *)field)->at; }
static void static_value(void *field, void *value) { *(void **)value = ((struct klass *)field_parent(field))->statics[((struct field *)field)->at]; }
static void *class_of(void *object) { return *(void **)object; }
static void *thread(void) { return &image; }
static const uint16_t *chars(void *string) { return (uint16_t *)((char *)string + 0x14); }
static int32_t length(void *string) { return *(int32_t *)((char *)string + 0x10); }

static void show(enum topic t, enum result result, const struct text *out) {
    if (result != READ_MORE) printf("%s %d %s %s\n", topic_names[t], result, reader_missing() ? reader_missing() : "-", out->s);
}

// The same order of work as tick() in main.c.
static void run(int turns) {
    static struct text strip, text_;
    static int more;
    static enum topic job;
    while (turns--) {
        int stage = reader_stage();
        printf("stage %d - \n", stage);
        if (stage >= 3) show(NOW, reader_read(NOW, 1, &strip), &strip);
        if (stage < 4) {
            more = 0;
            continue;
        }
        int first = !more;
        if (first) job = reader_turn();
        enum result result = reader_read(job, first, &text_);
        more = result == READ_MORE;
        show(job, result, &text_);
        if (is("grows") && job == TASKS && more) {
            static int once;
            if (!once++) gain(task("TASK.late", NULL, "Late", 1, 0, 0, when(3, 0), LIST()));
        }
    }
}

int main(int argc, char **argv) {
    situation = argc > 1 ? argv[1] : "play";
    build();
    struct il2cpp il = {domain_get, assemblies, image_of, class_named, static_data, field_named, field_parent, field_offset, static_value, class_of, thread, chars, length};
    reader_start(&il);
    run(40);
    if (is("othersave") || is("sameplace")) {
        if (is("othersave")) {
            flag(world, 0x18, 0), flag(world, 0x19, 0);
            run(2);
            flag(world, 0x18, 1), flag(world, 0x19, 1);
        }
        set(world, 0x48, character(5));
        run(40);
    }
    for (const char *odd; (odd = reader_rejected());) printf("rejected 0 - %s\n", odd);
    return 0;
}
