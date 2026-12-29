// A made-up game in memory, with the classes and field names of the real one, so that reader.c runs on a Mac or Linux.
// Prints one line per finished reading: <topic> <result> <missing name> <body>, then what was rejected.
//   harness <situation>: play, menu, loading, scene, moved (into another area), revealed (all icons bought),
//                        othersave (back to the title, then a save with less),
//                        odd (values out of range), renamed (names this version lacks),
//                        nostore, nogain, onestate (one name lacks: m_groupMap, m_gained, one icon's m_id)
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../reader.h"

struct field {
    const char *name;
    size_t at;
};
struct klass {
    const char *space, *name;
    struct field fields[16];
    void *statics[4];
};
static const char *situation;
static int is(const char *s) { return !strcmp(situation, s); }

#define UNITY {"m_CachedPtr", 0x10}
#define CLASS(id, space, ...) static struct klass id = {space, #id, {__VA_ARGS__}, {0}}
// Classes found by name; for static fields "at" is the place in `statics`.
CLASS(GameStateMachine, "", {"m_instance", 0}, {"<CurrentState>k__BackingField", 0x18});
CLASS(GameController, "", {"Instance", 0}, UNITY, {"m_isLoadingGame", 0x40});
CLASS(GameWorld, "", {"Instance", 0}, UNITY, {"CurrentArea", 0x48}, {"m_revealedIcons", 0x50}, {"AllMapIconsRevealed", 0x60});
CLASS(PlayerUberStateGroup, "", {"Instance", 0}, UNITY, {"PlayerUberState", 0x30});
CLASS(QuestsController, "", {"Instance", 0}, UNITY, {"Quests", 0x20}, {"m_quests", 0x28}, {"m_activeQuest", 0x38});
CLASS(Characters, "Game", {"m_sein", 0});
CLASS(UberStateController, "Moon", {"m_currentStateValueStore", 0});
// The rest is only reached through objects.
CLASS(RuntimeArea, "x", {"Area", 0x10}, {"Icons", 0x18});
CLASS(Area, "x", UNITY, {"WorldMapAreaUniqueID", 0x38}, {"CageStructureTool", 0x58});
CLASS(Cage, "x", UNITY, {"Vertices", 0x18}, {"Faces", 0x28});
CLASS(Vertex, "x", {"Position", 0x10}, {"ID", 0x20});
CLASS(Face, "x", {"Triangles", 0x10}, {"Vertices", 0x18}, {"ID", 0x20});
CLASS(Icon, "x", {"Guid", 0x10}, {"Icon", 0x18}, {"Position", 0x1C}, {"IsSecret", 0x30}, {"IsCollectedState", 0x38}, {"Condition", 0x40});
CLASS(MoonGuid, "x", {"A", 0x10}, {"B", 0x14}, {"C", 0x18}, {"D", 0x1C});
CLASS(Descriptor, "x", UNITY, {"m_state", 0x30});
CLASS(PlayerState, "x", {"Inventory", 0x18}, {"Shards", 0x20}, {"AreaMapInfo", 0x38});
CLASS(Inventory, "x", {"m_bindings", 0x20}, {"m_experience", 0x30}, {"m_ore", 0x34}, {"m_keystones", 0x38});
CLASS(InventoryItem, "x", {"m_type", 0x10});
CLASS(Shards, "x", {"m_shardsList", 0x18}, {"m_shardSlotCount", 0x20});
CLASS(Shard, "x", {"m_type", 0x10}, {"m_level", 0x14}, {"m_gained", 0x19}, {"m_index", 0x1C});
CLASS(MapInfo, "x", {"m_areaFaceData", 0x18});
CLASS(Sein, "x", UNITY, {"PlatformBehaviour", 0x20});
CLASS(PlatformBehaviour, "x", UNITY, {"PlatformMovement", 0x28});
CLASS(Movement, "x", UNITY, {"m_prevPosition", 0x90});
CLASS(BoolState, "x", UNITY, {"m_id", 0x18}, {"Group", 0x28}, {"DefaultValue", 0x30});
CLASS(OddState, "x", UNITY, {"Group", 0x28});
CLASS(StateGroup, "x", UNITY, {"m_id", 0x18});
CLASS(UberID, "x", {"m_id", 0x10});
CLASS(ValueStore, "x", {"m_groupMap", 0x18});
CLASS(ValueGroup, "x", {"m_boolStateMap", 0x18}, {"m_floatStateMap", 0x20}, {"m_intStateMap", 0x28}, {"m_byteStateMap", 0x30});
CLASS(Quest, "x", UNITY, {"MoonGuid", 0x18}, {"NameMessageProvider", 0x20}, {"ShortDescriptionMessageProvider", 0x28}, {"DescriptionMessageProvider", 0x30});
CLASS(RuntimeQuest, "x", {"MoonGuid", 0x10}, {"Type", 0x18}, {"m_stateOffset", 0x1C}, {"m_uberState", 0x28}, {"m_chained", 0x30});
CLASS(Messages, "x", UNITY, {"Messages", 0x18});
CLASS(CompoundMessage, "x", UNITY, {"Prefix", 0x18});
CLASS(Message, "x", {"English", 0x10});
CLASS(List, "x", {"_items", 0x10}, {"_size", 0x18});
CLASS(Table, "x", {"entries", 0x18}, {"count", 0x20});
CLASS(HashSet, "x", {"_slots", 0x18}, {"_lastIndex", 0x24});
CLASS(Array, "x", {0});
CLASS(String, "x", {0});

static void set(void *object, size_t at, void *value) { *(void **)((char *)object + at) = value; }
static void num(void *object, size_t at, int value) { *(int *)((char *)object + at) = value; }
static void real(void *object, size_t at, float value) { *(float *)((char *)object + at) = value; }
static void yes(void *object, size_t at) { ((char *)object)[at] = 1; }
static void *make(struct klass *k) {
    void *object = calloc(1, 0x100);
    set(object, 0, k);
    for (int i = 0; i < 16 && k->fields[i].name; i++)
        if (!strcmp(k->fields[i].name, "m_CachedPtr")) set(object, 0x10, object);
    return object;
}
static char *array(int room, size_t size) {
    char *a = calloc(1, 0x20 + (size_t)room * size);
    set(a, 0, &Array);
    num(a, 0x18, room);
    return a;
}
static void *list(int n, const void *values, size_t size) {
    void *l = make(&List);
    char *a = array(n + 3, size); // the game's lists have room to grow too
    if (n) memcpy(a + 0x20, values, (size_t)n * size);
    set(l, 0x10, a);
    num(l, 0x18, n);
    return l;
}
#define OBJECTS(...) list(sizeof((void *[]){__VA_ARGS__}) / 8, (void *[]){__VA_ARGS__}, 8)
#define NUMBERS(...) list(sizeof((int[]){__VA_ARGS__}) / 4, (int[]){__VA_ARGS__}, 4)
static void *text(const char *s) {
    void *t = calloc(1, 0x18 + 2 * strlen(s));
    set(t, 0, &String);
    num(t, 0x10, (int)strlen(s));
    for (int i = 0; s[i]; i++) ((uint16_t *)((char *)t + 0x14))[i] = (uint8_t)s[i]; // Latin-1
    return t;
}
static void *id(int value) {
    void *i = make(&UberID);
    num(i, 0x10, value);
    return i;
}
struct table {
    void *object;
    char *entries;
    int used;
    size_t size;
};
static struct table table(size_t size) {
    struct table t = {make(&Table), array(60, size), 0, size};
    set(t.object, 0x18, t.entries);
    return t;
}
static char *entry(struct table *t, int hash) {
    char *e = t->entries + 0x20 + (size_t)t->used++ * t->size;
    num(e, 0, hash);
    num(t->object, 0x20, t->used);
    return e;
}
static void *guid(int a) {
    void *g = make(&MoonGuid);
    num(g, 0x10, a), num(g, 0x14, 2), num(g, 0x18, 3), num(g, 0x1C, 4);
    return g;
}

static struct table bools, ints;
static void *group;
static void *state(int number) { // a yes-or-no state; what it is comes from the store
    void *s = make(&BoolState);
    set(s, 0x18, id(number));
    set(s, 0x28, group);
    return s;
}
static void stored(struct table *t, int number, int value) {
    char *e = entry(t, 1);
    set(e, 8, id(number));
    num(e, 16, value);
}

static void *room(int number, void *corners) {
    void *f = make(&Face);
    num(f, 0x20, number);
    set(f, 0x18, corners);
    return f;
}
static void *vertex(float x, float y) {
    void *v = make(&Vertex);
    real(v, 0x10, x), real(v, 0x14, y);
    return v;
}
static void *icon(int kind, float x, float y, int collected, int number) {
    void *i = make(&Icon);
    set(i, 0x10, guid(number));
    num(i, 0x18, kind);
    real(i, 0x1C, x), real(i, 0x20, y);
    if (collected >= 0) set(i, 0x38, state(collected));
    return i;
}
static void *area(int number, int icons) {
    void *runtime = make(&RuntimeArea), *a = make(&Area), *cage = make(&Cage), *all[60];
    num(a, 0x38, number);
    set(a, 0x58, cage);
    set(cage, 0x18, OBJECTS(vertex(0, 0), vertex(10, 0), vertex(10, -5.55f), vertex(0, -5), vertex(20, 0), vertex(20, -5)));
    set(cage, 0x28, OBJECTS(room(7, NUMBERS(0, 1, 2, 3)), room(3, NUMBERS(1, 4, 5, 2)), room(9, NUMBERS(0, 1, 2))));
    set(runtime, 0x10, a);
    all[0] = icon(33, 3, -2, 100, 1);                         // health fragment, taken
    all[1] = icon(29, 12, -3, 101, 2), yes(all[1], 0x30);     // ore, secret, still there
    all[2] = icon(28, 5, -1, -1, 3);                          // well without a state
    all[3] = icon(17, 15, -1, 102, 4), set(all[3], 0x40, a);  // Spirit Light behind a condition
    all[4] = icon(24, 16, -1, 103, 5);                        // shard, bought on the map; not in the store
    if (is("onestate")) set(*(void **)((char *)all[0] + 0x38), 0, &OddState); // of a kind we do not know
    for (int i = 5; i < icons; i++) all[i] = icon(0, (float)i, -4, 101, 100 + i);
    set(runtime, 0x18, list(icons, all, 8));
    return runtime;
}
static void *shard(int type, int level, int gained, int at) {
    void *s = make(&Shard);
    ((char *)s)[0x10] = (char)type;
    num(s, 0x14, level);
    if (gained) yes(s, 0x19);
    num(s, 0x1C, at);
    return s;
}
static void *say(const char *s) {
    void *m = make(&Messages), *one = make(&Message);
    set(one, 0x10, text(s));
    set(m, 0x18, OBJECTS(one));
    return m;
}

static void *world, *machine, *map_info;
static void quest(struct table *running, void **written, int number, int kind, int offset, int uber, void *chained, void *name, void *words) {
    void *r = make(&RuntimeQuest), *q = make(&Quest);
    set(r, 0x10, guid(number)), num(r, 0x18, kind), num(r, 0x1C, offset), set(r, 0x28, state(uber)), set(r, 0x30, chained);
    char *e = entry(running, 1);
    set(e, 8, guid(number)), set(e, 16, r);
    set(q, 0x18, guid(number)), set(q, 0x20, name), set(q, 0x28, words);
    *written = q;
}

static void build(void) {
    machine = make(&GameStateMachine);
    void *controller = make(&GameController);
    GameStateMachine.statics[0] = machine;
    GameController.statics[0] = controller;
    num(machine, 0x18, is("menu") ? 2 : is("scene") ? 5 : is("odd") ? 3 : 3);
    if (is("loading")) yes(controller, 0x40);
    if (is("menu")) return;

    group = make(&StateGroup);
    set(group, 0x18, id(5));
    bools = table(24), ints = table(24);
    void *store = make(&ValueStore), *values = make(&ValueGroup);
    struct table groups = table(24);
    set(entry(&groups, -1), 8, (void *)8); // a freed entry; its pointer must never be followed
    char *e = entry(&groups, 1);
    set(e, 8, id(5)), set(e, 16, values);
    set(store, 0x18, groups.object);
    set(values, 0x18, bools.object), set(values, 0x28, ints.object);
    set(values, 0x20, table(24).object), set(values, 0x30, table(24).object);
    UberStateController.statics[0] = store;
    stored(&bools, 100, 1), stored(&bools, 101, 0), stored(&bools, 102, 0);
    if (is("revealed")) stored(&bools, 200, 1);

    world = make(&GameWorld);
    GameWorld.statics[0] = world;
    set(world, 0x48, area(is("odd") ? 900 : 1, 30));
    set(world, 0x60, state(200));
    void *revealed = make(&HashSet);
    char *slots = array(8, 16);
    num(slots + 0x20, 0, -1), set(slots + 0x20, 8, (void *)8);
    num(slots + 0x30, 0, 1), set(slots + 0x30, 8, guid(5));
    set(revealed, 0x18, slots), num(revealed, 0x24, 2);
    set(world, 0x50, revealed);

    void *player = make(&PlayerUberStateGroup), *descriptor = make(&Descriptor), *all = make(&PlayerState), *bag = make(&Inventory), *shards = make(&Shards), *info = make(&MapInfo);
    PlayerUberStateGroup.statics[0] = player;
    set(player, 0x30, descriptor), set(descriptor, 0x30, all);
    set(all, 0x18, bag), set(all, 0x20, shards), set(all, 0x38, info);
    void *slot[3];
    for (int i = 0; i < 3; i++) slot[i] = make(&InventoryItem), num(slot[i], 0x10, (int[]){1002, is("odd") ? 123456 : 2010, 0}[i]);
    set(bag, 0x20, OBJECTS(slot[0], slot[1], slot[2]));
    num(bag, 0x30, 1250), num(bag, 0x34, is("odd") ? -7 : 6), num(bag, 0x38, 2);
    num(shards, 0x20, 4);
    set(shards, 0x18, OBJECTS(shard(39, 0, 1, 2), shard(8, 1, 1, 0), shard(22, 0, 1, -1), shard(1, is("odd") ? 77 : 0, 1, 1), shard(9, 0, 0, 3)));
    struct table areas = table(24), rooms = table(16);
    e = entry(&areas, 4);
    num(e, 8, 4), set(e, 16, table(16).object);
    e = entry(&areas, 1);
    num(e, 8, 1), set(e, 16, rooms.object);
    e = entry(&rooms, 3), num(e, 8, 3), e[12] = 1;
    e = entry(&rooms, 7), num(e, 8, 7), e[12] = 2;
    set(info, 0x18, areas.object);
    map_info = info;

    void *sein = make(&Sein), *behaviour = make(&PlatformBehaviour), *movement = make(&Movement);
    Characters.statics[0] = sein;
    set(sein, 0x20, behaviour), set(behaviour, 0x28, movement);
    real(movement, 0x90, is("odd") ? 9e9f : 4.4f), real(movement, 0x94, -2.6f);

    void *quests = make(&QuestsController), *written[6], *compound = make(&CompoundMessage);
    QuestsController.statics[0] = quests;
    struct table running = table(24);
    stored(&ints, 300, 1), stored(&ints, 301, 4), stored(&ints, 302, 2), stored(&ints, 303, 0);
    quest(&running, &written[0], 11, 1, 0, 300, NULL, say("Hand to \"Hand\""), say("Bring it to the \xE9lder."));
    quest(&running, &written[1], 12, 0, 3, 301, world, say("Main"), NULL);
    quest(&running, &written[2], 13, 1, 0, 302, NULL, say("Done"), NULL);
    quest(&running, &written[3], 14, 2, 0, 303, NULL, say("Not heard of yet"), NULL);
    quest(&running, &written[4], 15, 1, 0, 300, NULL, compound, NULL); // a name put together another way
    quest(&running, &written[5], 16, 1, 0, 399, NULL, say("No state"), NULL);
    set(quests, 0x20, list(6, written, 8));
    set(quests, 0x28, running.object);
    set(quests, 0x38, *(void **)(running.entries + 0x20 + 24 + 16)); // follows the main one
}

// ---- the il2cpp functions reader.c calls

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
    static struct klass *const known[] = {&GameStateMachine, &GameController, &GameWorld, &PlayerUberStateGroup, &QuestsController, &Characters, &UberStateController};
    if (i != &image || (is("renamed") && !strcmp(name, "QuestsController"))) return NULL;
    for (size_t k = 0; k < sizeof known / 8; k++)
        if (!strcmp(known[k]->name, name) && !strcmp(known[k]->space, space)) return known[k];
    return NULL;
}
static void *field_named(void *klass, const char *name) {
    if (is("renamed") && (!strcmp(name, "m_ore") || !strcmp(name, "IsSecret") || !strcmp(name, "m_prevPosition"))) return NULL;
    if ((is("nostore") && !strcmp(name, "m_groupMap")) || (is("nogain") && !strcmp(name, "m_gained"))) return NULL;
    struct klass *k = klass;
    for (int i = 0; i < 16 && k->fields[i].name; i++)
        if (!strcmp(k->fields[i].name, name)) return &k->fields[i];
    return NULL;
}
static size_t field_offset(void *field) { return ((struct field *)field)->at; }
static void static_value(void *field, void *value) {
    static struct klass *const known[] = {&GameStateMachine, &GameController, &GameWorld, &PlayerUberStateGroup, &QuestsController, &Characters, &UberStateController};
    for (size_t k = 0; k < sizeof known / 8; k++)
        if ((struct field *)field >= known[k]->fields && (struct field *)field < known[k]->fields + 16) *(void **)value = known[k]->statics[0];
}
static void *class_of(void *object) { return *(void **)object; }
static void *thread(void) { return &image; }
static const uint16_t *chars(void *string) { return (uint16_t *)((char *)string + 0x14); }
static int32_t length(void *string) { return *(int32_t *)((char *)string + 0x10); }

static void show(enum topic t, enum result result, const struct text *out) {
    if (result != READ_MORE) printf("%s %d %s %s\n", topic_names[t], result, reader_missing() ? reader_missing() : "-", out->s);
}

// The same order of work as tick() in main.c.
static void run(int turns) {
    static struct text place, text;
    static int more;
    static enum topic job;
    while (turns--) {
        int stage = reader_stage();
        printf("stage %d - \n", stage);
        if (stage >= 3) show(PLACE, reader_read(PLACE, 1, &place), &place);
        if (stage < 4) {
            more = 0;
            continue;
        }
        int first = !more;
        if (first) job = reader_turn();
        enum result result = reader_read(job, first, &text);
        more = result == READ_MORE;
        show(job, result, &text);
    }
}

int main(int argc, char **argv) {
    situation = argc > 1 ? argv[1] : "play";
    const struct il2cpp functions = {domain_get, assemblies, image_of, class_named, field_named, field_offset, static_value, class_of, thread, chars, length};
    build();
    reader_start(&functions);
    if (is("moved")) { // in the middle of the icons of area 1
        run(3);
        set(world, 0x48, area(4, 5));
    }
    run(12);
    if (is("othersave")) {
        num(machine, 0x18, 2);
        run(2);
        num(machine, 0x18, 3);
        set(map_info, 0x18, table(24).object);
        run(12);
    }
    for (const char *odd; (odd = reader_rejected());) printf("rejected 1 - %s\n", odd);
    return 0;
}
