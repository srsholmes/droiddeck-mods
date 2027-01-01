// A made-up game in memory, laid out like the real one (field positions from the game's own metadata), so that
// reader.c runs on a Mac or Linux. Prints one line per topic: <topic> <result> <body>.
//   harness <situation>: field, battle, title, odd (values out of range), renamed (fields this version does not have), lost (the class everything hangs on is gone)
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../reader.h"

struct field {
    const char *name;
    size_t at;
};
struct klass {
    const char *name;
    struct field fields[12];
    void *statics;
};
static const char *situation;
static int is(const char *s) { return !strcmp(situation, s); }

#define AUTO(name) "<" name ">k__BackingField"
static struct klass Users = {"UserDataManager", {{"instance", 0}, {"normalOwnedItems", 0x10}, {AUTO("OwnedCharacterList"), 0x30}, {AUTO("corpsList"), 0x50}, {AUTO("CurrentMapId"), 0x80}}, 0};
static struct klass Scenes = {"SceneManager", {{"instance", 0}, {"activeSceneDic", 0x28}}, 0};
static struct klass Storage = {"DataStorage", {{"instance", 8}, {"scenario", 0x10}, {"treasure", 0x18}}, 0};
static struct klass Battles = {"BattlePlugManager", {{"instance", 0}, {"isBattle", 0x10}, {AUTO("InstantiateManager"), 0x58}, {AUTO("MonsterParty"), 0x60}, {AUTO("BattleStatusControl"), 0x70}, {AUTO("BattleStealItemPlug"), 0xC8}}, 0};
static struct klass Stager = {"InstantiateManager", {{AUTO("battleEnemyInstanceData"), 0x38}}, 0}, Staged = {"BattleEnemyInstanceData", {{AUTO("monsterParty"), 0x10}}, 0};
static struct klass List = {"List`1", {{"_items", 0x10}, {"_size", 0x18}}, 0};
static struct klass Table = {"Dictionary`2", {{"entries", 0x18}, {"count", 0x20}}, 0};
static struct klass Array = {"Array", {{0}}, 0}, Text = {"String", {{0}}, 0}, Boxed = {"Boxed", {{0}}, 0}, Transform = {"Transform", {{0}}, 0}, Player = {"FieldPlayer", {{0}}, 0};
static struct klass Corps = {"Corps", {{"saveData", 0x10}}, 0}, CorpsSave = {"CorpsSaveData", {{"characterId", 0x14}}, 0};
static struct klass Character = {"OwnedCharacterData", {{AUTO("CommandList"), 0x18}, {AUTO("OwnedAbilityList"), 0x20}, {"parameter", 0x88}, {"saveData", 0x90}}, 0};
static struct klass CharacterSave = {"OwnedCharacterSaveData", {{"id", 0x10}, {"characterStatusId", 0x14}, {"name", 0x20}, {"magicStoneId", 0x98}}, 0};
static struct klass Parameter = {"CharacterParameterBase", {{"currentHP", 0x14}, {"currentMP", 0x18}, {AUTO("CurrentConditionList"), 0x88}}, 0};
static struct klass Condition = {"Condition", {{0}}, 0};
static struct klass Ability = {"OwnedAbility", {{"saveData", 0x20}}, 0}, AbilitySave = {"OwnedAbilitySaveData", {{"contentId", 0x14}, {"skillLevel", 0x18}}, 0};
static struct klass Item = {"OwnedItemData", {{"saveData", 0x80}}, 0}, ItemSave = {"OwnedItemSaveData", {{"contentId", 0x10}, {"count", 0x14}}, 0};
static struct klass Master = {"MasterBase", {{"valueIntList", 0x18}}, 0}, Flags = {"Flags", {{"bits", 0x10}}, 0};
static struct klass SubScenes = {"SubSceneManager", {{"sceneList", 0x28}}, 0}, Element = {"SceneElement", {{AUTO("SceneComponent"), 0x28}}, 0};
static struct klass FieldMap = {"FieldMap", {{"fieldController", 0x90}}, 0}, Menu = {"MenuScene", {{0}}, 0};
static struct klass Controller = {"FieldController", {{"mapManager", 0x40}, {"player", 0xA0}}, 0}, Maps = {"MapManager", {{"currentMapModel", 0x1A0}}, 0};
static struct klass Model = {"MapModel", {{"assetData", 0x40}}, 0}, Asset = {"MapAssetData", {{"mapRange", 0xF8}}, 0};
static struct klass Control = {"BattleStatusControl", {{AUTO("BattleStatusControlInfo"), 0x18}}, 0}, Info = {"BattleStatusControlInfo", {{"battlePlayerDatas", 0x10}, {"battleEnemyDatas", 0x18}}, 0};
static struct klass Enemy = {"BattleEnemyData", {{AUTO("BattleUnitDataInfo"), 0x30}, {AUTO("MonsterMaster"), 0x60}, {AUTO("UniqueId"), 0x68}}, 0};
static struct klass Fighter = {"BattlePlayerData", {{AUTO("BattleUnitDataInfo"), 0x30}, {AUTO("ownedCharacterData"), 0x60}}, 0};
static struct klass UnitInfo = {"BattleUnitDataInfo", {{AUTO("Parameter"), 0x10}}, 0}, Thief = {"BattleStealItemPlug", {{"stealedTargetsDic", 0x18}}, 0};
static struct klass *const statics[] = {&Users, &Scenes, &Storage, &Battles};

static void *make(struct klass *k) {
    void **object = calloc(1, 0x400);
    object[0] = k;
    return object;
}
static void set(void *object, size_t at, void *value) { *(void **)((char *)object + at) = value; }
static void num(void *object, size_t at, int value) { *(int *)((char *)object + at) = value; }
static void *array(int length, size_t size) {
    char *a = calloc(1, 0x20 + (size_t)length * size);
    *(void **)a = &Array;
    num(a, 0x18, length);
    return a;
}
static void *list(int n, void **items) {
    void *l = make(&List), *a = array(n + 3, 8); // the game's lists have room to grow too
    if (n) memcpy((char *)a + 0x20, items, (size_t)n * 8);
    set(l, 0x10, a);
    num(l, 0x18, n);
    return l;
}
#define LIST(...) list(sizeof((void *[]){__VA_ARGS__}) / 8, (void *[]){__VA_ARGS__})
static void *objects(int n, void **values) { // key, object; the second entry is a freed one
    void *t = make(&Table), *a = array(n + 4, 24);
    for (int i = 0, e = 0; i < n; i++, e++) {
        if (e == 1) num(a, 0x20 + 24, -1), set(a, 0x20 + 24 + 16, (void *)8), e++; // a pointer nobody may follow
        num(a, 0x20 + (size_t)e * 24, 7);
        set(a, 0x20 + (size_t)e * 24 + 16, values[i]);
    }
    set(t, 0x18, a);
    num(t, 0x20, n + (n > 1));
    return t;
}
#define OBJECTS(...) objects(sizeof((void *[]){__VA_ARGS__}) / 8, (void *[]){__VA_ARGS__})
static void *pairs(int n, int (*values)[2]) {
    void *t = make(&Table), *a = array(n + 2, 16);
    for (int i = 0; i < n; i++) num(a, 0x20 + (size_t)i * 16, 7), num(a, 0x28 + (size_t)i * 16, values[i][0]), num(a, 0x2C + (size_t)i * 16, values[i][1]);
    set(t, 0x18, a);
    num(t, 0x20, n);
    return t;
}
static void *text(int length, const uint16_t *s) {
    void *t = make(&Text);
    num(t, 0x10, length);
    memcpy((char *)t + 0x14, s, (size_t)length * 2);
    return t;
}
static void *master(int id) {
    void *m = make(&Master), *a = array(4, 4);
    num(a, 0x20, id);
    set(m, 0x18, a);
    return m;
}
static void *pair_save(struct klass *outer, size_t at, struct klass *inner, size_t a, int x, size_t b, int y) {
    void *o = make(outer), *s = make(inner);
    num(s, a, x);
    num(s, b, y);
    set(o, at, s);
    return o;
}
static void *skill(int content, int percent) { return pair_save(&Ability, 0x20, &AbilitySave, 0x14, content, 0x18, percent); }
static void *item(int content, int count) { return pair_save(&Item, 0x80, &ItemSave, 0x10, content, 0x14, count); }
static void *seat(int character) { return pair_save(&Corps, 0x10, &CorpsSave, 0x10, 1, 0x14, character); }
static void *parameter(int hp, int mp) {
    void *p = make(&Parameter);
    num(p, 0x14, hp);
    num(p, 0x18, mp);
    return p;
}
static void *condition(int type, int attack_target) {
    void *c = make(&Condition);
    num(c, 0x24, type);
    num(c, 0x20, attack_target);
    return c;
}
static void *character(int id, int status, void *name, int esper, void *p, void *commands, void *skills) {
    void *c = make(&Character), *s = make(&CharacterSave);
    num(s, 0x10, id);
    num(s, 0x14, status);
    set(s, 0x20, name);
    num(s, 0x98, esper);
    set(c, 0x90, s);
    set(c, 0x88, p);
    set(c, 0x18, commands);
    set(c, 0x20, skills);
    return c;
}
static void *unit(struct klass *k, void *p) {
    void *u = make(k), *info = make(&UnitInfo);
    set(info, 0x10, p);
    set(u, 0x30, info);
    return u;
}
static void *flags(unsigned first, unsigned last) {
    void *f = make(&Flags), *a = array(128, 4);
    num(a, 0x20, (int)first);
    num(a, 0x20 + 31 * 4, (int)last);
    set(f, 0x10, a);
    return f;
}

static float world[3];

static void build(void) {
    for (int i = 0; i < 4; i++) statics[i]->statics = calloc(1, 64);
    void *user = make(&Users), *storage = make(&Storage), *scenes = make(&Scenes), *plug = make(&Battles);
    set(Users.statics, 0, user);
    if (is("title")) return; // classes are there, the rest is not made yet
    set(Storage.statics, 8, storage);
    set(Scenes.statics, 0, scenes);
    set(Battles.statics, 0, plug);
    int odd = is("odd");

    num(user, 0x80, 396);
    static const uint16_t locke[] = {'L', 'o', '"', 0xE9, 0xD83D, 0xDE00}, broken[] = {0xD800, 'x', 9};
    void *walking = parameter(odd ? -5 : 688, 41);
    void *a = character(11, 2, text(6, locke), 62, walking, LIST(master(10), master(7)), LIST(skill(372, 60), skill(377, 0), skill(373, 30)));
    void *b = character(12, 7, text(3, broken), 0, parameter(402, 96), LIST(master(7)), LIST(skill(371, 100), skill(9, 250)));
    void *c = character(13, 1, NULL, 0, NULL, NULL, NULL);
    set(user, 0x30, LIST(a, c, b));
    set(user, 0x50, LIST(seat(12), seat(0), seat(11), seat(99)));
    set(user, 0x10, OBJECTS(item(2, 12), item(32, 1), item(5, 0)));
    set(storage, 0x10, flags(0x80000001, 0x10));
    set(storage, 0x18, flags(2, 0));

    // The room is a part of its map file: its corner is at tile 10,20 and it is 20 by 30 tiles.
    void *map = make(&FieldMap), *controller = make(&Controller), *maps = make(&Maps), *model = make(&Model), *asset = make(&Asset);
    int range[] = {10, 20, 20, odd ? 0 : 30};
    memcpy((char *)asset + 0xF8, range, sizeof range);
    set(model, 0x40, asset);
    set(maps, 0x1A0, model);
    set(controller, 0x40, maps);
    set(controller, 0xA0, make(&Player));
    set(map, 0x90, controller);
    world[0] = -24.0f; // a tile and a half left of the middle
    world[1] = 40.0f;  // two and a half above it
    void *menu = make(&Element), *field = make(&Element), *sub = make(&SubScenes);
    set(menu, 0x28, make(&Menu));
    set(field, 0x28, map);
    set(sub, 0x28, OBJECTS(menu, field));
    set(scenes, 0x28, OBJECTS(sub));

    if (!is("battle") && !is("bare") && !is("blind")) return;
    num(plug, 0x10, 1);
    // As in the game: the plug's own MonsterParty stays empty.
    void *stager = make(&Stager), *staged = make(&Staged);
    set(staged, 0x10, master(439));
    set(stager, 0x38, staged);
    set(plug, 0x58, stager);
    void *control = make(&Control), *info = make(&Info), *thief = make(&Thief);
    // Copies, as in the game: the party's own objects are not in the fight. Listed the other way round to show that the id counts.
    void *hurt = parameter(100, 7), *other = parameter(55, 90);
    set(hurt, 0x88, LIST(condition(10, 0), condition(607, 0)));
    void *fighter = unit(&Fighter, hurt), *second = unit(&Fighter, other);
    set(fighter, 0x60, character(11, 2, text(6, locke), 62, hurt, LIST(master(10)), LIST(skill(372, 60))));
    set(second, 0x60, character(12, 7, NULL, 0, other, LIST(master(7)), LIST(skill(371, 100))));
    set(info, 0x10, LIST(fighter, second));
    void *seen = parameter(2410, 0), *gone = parameter(0, 0);
    set(seen, 0x88, LIST(condition(10, 0)));
    set(gone, 0x88, LIST(condition(10, 0), condition(625, 1)));
    void *boss = unit(&Enemy, seen), *helper = unit(&Enemy, gone);
    set(boss, 0x60, master(264));
    num(boss, 0x68, 1);
    set(helper, 0x60, master(62));
    num(helper, 0x68, 2);
    set(info, 0x18, LIST(boss, helper));
    set(control, 0x18, info);
    set(plug, 0x70, control);
    set(thief, 0x18, pairs(1, (int[][2]){{26401, 1}}));
    set(plug, 0xC8, thief);
}

// ---- the fake il2cpp

static void *domain_get(void) { return situation ? (void *)&situation : NULL; }
static void **domain_get_assemblies(void *d, size_t *n) {
    static void *all[] = {(void *)"mscorlib.dll", (void *)"Assembly-CSharp.dll"};
    (void)d;
    *n = 2;
    return all;
}
static void *assembly_get_image(void *a) { return a; }
static const char *image_get_name(void *i) { return i; }
static void *class_from_name(void *image, const char *space, const char *name) {
    if (strcmp(image, "Assembly-CSharp.dll") || strncmp(space, "Last.", 5)) return NULL;
    if (is("renamed") && !strcmp(name, "DataStorage")) return NULL;
    if (is("lost") && !strcmp(name, "UserDataManager")) return NULL;
    for (int i = 0; i < 4; i++)
        if (!strcmp(statics[i]->name, name)) return statics[i];
    return NULL;
}
static void *class_get_field_from_name(void *k, const char *name) {
    if (is("bare") && (!strcmp(name, "currentHP") || !strcmp(name, "currentMP") || !strcmp(name, "stealedTargetsDic"))) return NULL;
    if (is("blind") && !strcmp(name, "isBattle")) return NULL;
    if (is("renamed") && (!strcmp(name, "fieldController") || !strcmp(name, "magicStoneId"))) return NULL;
    for (struct field *f = ((struct klass *)k)->fields; f->name; f++)
        if (!strcmp(f->name, name)) return f;
    return NULL;
}
static size_t field_get_offset(void *f) { return ((struct field *)f)->at; }
static void *class_get_static_field_data(void *k) { return ((struct klass *)k)->statics; }
static void *class_get_method_from_name(void *k, const char *name, int args) { return (void)k, args ? NULL : (void *)name; }
static const char *class_get_name(void *k) { return ((struct klass *)k)->name; }
static void *object_get_class(void *o) { return *(void **)o; }
static void *object_unbox(void *o) { return (char *)o + 0x10; }
static void *box(int v) {
    void *b = make(&Boxed);
    num(b, 0x10, v);
    return b;
}
static void *runtime_invoke(void *method, void *object, void **args, void **error) {
    const char *name = method;
    (void)args;
    if (!strcmp(name, "ConfirmedLevel")) return box(21);
    if (!strcmp(name, "ConfirmedMaxHp")) return box(3270);
    if (!strcmp(name, "ConfirmedMaxMp")) return *error = &Boxed, NULL; // it threw
    if (!strcmp(name, "ConfirmedResistanceAttributeList")) return pairs(3, (int[][2]){{6, 1}, {2, 4}, {40, 1}});
    if (!strcmp(name, "get_AttackTarget")) return box(*(int *)((char *)object + 0x20));
    if (!strcmp(name, "get_ConditionType")) return box(*(int *)((char *)object + 0x24));
    if (!strcmp(name, "get_transform")) return make(&Transform);
    if (!strcmp(name, "get_position") && *(struct klass **)object == &Transform) {
        void *b = make(&Boxed);
        memcpy((char *)b + 0x10, world, sizeof world);
        return b;
    }
    abort();
}
static void *thread_current(void) { return &situation; }
static const uint16_t *string_chars(void *s) { return (uint16_t *)((char *)s + 0x14); }
static int32_t string_length(void *s) { return *(int32_t *)((char *)s + 0x10); }

int main(int argc, char **argv) {
    static struct text out;
    situation = argc > 1 ? argv[1] : "field";
    build();
#define X(type, name, args) .name = name,
    struct il2cpp fake = {IL2CPP(X)};
#undef X
    reader_start(&fake);
    int stage = reader_stage();
    printf("stage %d %s\n", stage, reader_missing() ? reader_missing() : "-");
    for (int round = 0; round < 2; round++) // twice: the second time everything is looked up already
        for (int t = 0; t < TOPICS; t++) {
            enum result r = reader_read(t, &out);
            const char *gap = reader_missing();
            if (round) printf("%s %d %s %s\n", topic_names[t], r, gap ? gap : "-", r == READ_OK ? out.s : "");
        }
    return 0;
}
