// A made-up game in memory, laid out like the real one (field positions from the game's own metadata), so that
// reader.c runs on a Mac or Linux. Prints one line per topic: <topic> <result> <gap> <body>, then what was rejected.
//   harness <situation>: run, levelup, menu, over, loading, reroll (then a new run), odd (values out of range), renamed (fields this version lacks)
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
    struct field fields[20];
    void *statics;
};
static const char *situation;
static int is(const char *s) { return !strcmp(situation, s); }

#define AUTO(name) "<" name ">k__BackingField"
#define UNITY {"m_CachedPtr", 0x10}
static struct klass GM = {"GM", {{"Core", 0}}, 0};
static struct klass Factory = {"LevelUpFactory", {{"_specialWeapons", 0x10}, {"_banishedWeapons", 0x18}, {"_weightedStore", 0x20}}, 0};
static struct klass Manager = {"GameManager", {UNITY, {"_playerOptions", 0x90}, {"_stage", 0xB8}, {"_dataManager", 0x108}, {"_mainCharacters", 0x340}, {AUTO("LevelUpPage"), 0x3E8}, {AUTO("SurvivedSeconds"), 0x4C8}}, 0};
static struct klass Hero = {"CharacterController", {UNITY, {"_weaponsManager", 0xC0}, {"_accessoriesManager", 0xC8}, {"_level", 0x264}, {"_maxWeaponCount", 0x2F4}, {"_maxAccessoryCount", 0x2F8}, {"_maxWeaponBonus", 0x2FC}, {"_maxAccessoryBonus", 0x300}}, 0};
static struct klass Equipped = {"EquipmentManager", {UNITY, {AUTO("ActiveEquipment"), 0x28}}, 0}, Equipment = {"Equipment", {UNITY, {"_equipmentType", 0x48}, {AUTO("Level"), 0x4C}}, 0};
static struct klass Stage = {"Stage", {UNITY, {"_stageType", 0x40}, {"_currentMinute", 0x44}, {AUTO("StageMods"), 0x2A8}}, 0};
static struct klass Mods = {"StageModifiers", {{AUTO("TimeLimit"), 0x10}, {AUTO("EndCycles"), 0x60}}, 0};
static struct klass Data = {"DataManager", {{"_stageData", 0x30}, {"_weaponData", 0x38}, {"_adventureStageData", 0x148}}, 0};
static struct klass Options = {"PlayerOptions", {{"_mainGameConfig", 0x50}, {"_hostGameConfig", 0x58}, {"_onlineClientWithRunDataConfig", 0x68}, {"_currentAdventureSaveData", 0x80}}, 0};
static struct klass Save = {"PlayerOptionsData", {{AUTO("SelectedReapers"), 0x62}, {AUTO("RunCoins"), 0x98}, {AUTO("RunEnemies"), 0xA4}, {AUTO("CollectedWeapons"), 0x198}, {AUTO("SelectedAdventureType"), 0x360}}, 0};
static struct klass Page = {"LevelUpPage", {UNITY, {"View", 0x70}, {"_spawnedItems", 0x238}}, 0}, View = {"UIView", {UNITY, {"m_visibility", 0xF4}}, 0};
static struct klass Card = {"LevelUpItemUI", {UNITY, {"_data", 0xF0}, {"_type", 0x100}, {"_wlBreak", 0x118}, {"_itemData", 0x128}, {"_isLimitBreak", 0x138}}, 0};
static struct klass Limit = {"WeightedLimitBreak", {{"WeaponType", 0x14}}, 0}, Item = {"ItemData", {{AUTO("name"), 0x10}}, 0};
static struct klass Weapon = {"WeaponData", {{AUTO("hidden"), 0x10}, {AUTO("alwaysHidden"), 0x11}, {AUTO("name"), 0x20}, {AUTO("texture"), 0x38}, {AUTO("frameName"), 0x40}, {AUTO("isEvolution"), 0x60}, {AUTO("isSpecialOnly"), 0x61}, {AUTO("evolvesFrom"), 0x68}, {AUTO("requires"), 0x70}, {AUTO("requiresMax"), 0x78}, {AUTO("rarity"), 0x9C}, {AUTO("addEvolvedWeapon"), 0xE4}, {AUTO("isPowerUp"), 0x101}, {AUTO("hasUniqueRequirements"), 0x119}}, 0};
static struct klass Minute = {"StageData", {{AUTO("stageName"), 0x20}, {AUTO("minute"), 0xDC}, {AUTO("bosses"), 0x178}, {AUTO("treasure"), 0x180}, {AUTO("events"), 0x198}}, 0};
static struct klass Treasure = {"Treasure", {{AUTO("chances"), 0x10}, {AUTO("prizeTypes"), 0x20}}, 0}, Event = {"Event", {{AUTO("eventType"), 0x10}}, 0};
static struct klass List = {"List`1", {{"_items", 0x10}, {"_size", 0x18}}, 0}, Table = {"Dictionary`2", {{"_entries", 0x18}, {"_count", 0x20}}, 0};
static struct klass Ring = {"LinkedList`1", {{"head", 0x10}, {"count", 0x18}}, 0}, Node = {"LinkedListNode`1", {{"next", 0x18}, {"item", 0x28}}, 0};
static struct klass Array = {"Array", {{0}}, 0}, Text = {"String", {{0}}, 0};

static void set(void *object, size_t at, void *value) { *(void **)((char *)object + at) = value; }
static void num(void *object, size_t at, int value) { *(int *)((char *)object + at) = value; }
static void yes(void *object, size_t at) { ((char *)object)[at] = 1; }
static void *make(struct klass *k) {
    void *object = calloc(1, 0x600);
    set(object, 0, k);
    if (k->fields[0].name && !strcmp(k->fields[0].name, "m_CachedPtr")) set(object, 0x10, object);
    return object;
}
static void *list(int n, const void *values, size_t size) {
    void *l = make(&List);
    char *a = calloc(1, 0x20 + (size_t)(n + 3) * size); // the game's lists have room to grow too
    set(a, 0, &Array);
    num(a, 0x18, n + 3);
    if (n) memcpy(a + 0x20, values, (size_t)n * size);
    set(l, 0x10, a);
    num(l, 0x18, n);
    return l;
}
#define OBJECTS(...) list(sizeof((void *[]){__VA_ARGS__}) / 8, (void *[]){__VA_ARGS__}, 8)
#define NUMBERS(...) list(sizeof((int[]){__VA_ARGS__}) / 4, (int[]){__VA_ARGS__}, 4)
#define PAIRS(...) list(sizeof((int[][2]){__VA_ARGS__}) / 8, (int[][2]){__VA_ARGS__}, 8)
static void *text(const char *s) {
    void *t = make(&Text);
    num(t, 0x10, (int)strlen(s));
    for (int i = 0; s[i]; i++) ((uint16_t *)((char *)t + 0x14))[i] = (uint8_t)s[i];
    return t;
}
static void *ring(int n, const int *values) {
    void *r = make(&Ring), *first = NULL, *last = NULL;
    for (int i = 0; i < n; i++) {
        void *node = make(&Node);
        num(node, 0x28, values[i]);
        if (last) set(last, 0x18, node);
        else first = node;
        set(node, 0x18, first); // the real ring closes too
        last = node;
    }
    set(r, 0x10, first);
    num(r, 0x18, n);
    return r;
}
struct table {
    void *object;
    char *entries;
    int used;
};
static struct table table(void) {
    struct table t = {make(&Table), calloc(1, 0x20 + 40 * 24), 0};
    num(t.entries, 0x18, 40);
    set(t.object, 0x18, t.entries);
    return t;
}
static void entry(struct table *t, int hash, int key, void *value) {
    char *e = t->entries + 0x20 + t->used++ * 24;
    num(e, 0, hash);
    num(e, 8, key);
    set(e, 16, value);
    num(t->object, 0x20, t->used);
}

enum { WHIP = 3, KNIFE = 7, AXE = 9, HEART = 40, CANDLE = 41, SILVER = 42, TEAR = 100, SPIRAL = 101, SECRET = 102, BOX = 103, CORRIDOR = 104 };

static void *weapon(struct table *t, int id, const char *name, const char *frame, int levels, int into) {
    void *rows[10] = {0};
    for (int i = 0; i < levels; i++) rows[i] = make(&Weapon);
    set(rows[0], 0x20, text(name));
    set(rows[0], 0x38, text(frame ? "tps_lossless_icons" : "dlc_icons"));
    set(rows[0], 0x40, text(frame ? frame : "Other.png"));
    num(rows[0], 0x9C, 100);
    if (into) yes(rows[levels - 1], 0xE4), num(rows[levels - 1], 0xE8, into);
    entry(t, 1, id, list(levels, rows, 8));
    return rows[0];
}
static void *held(int type, int level) {
    void *e = make(&Equipment);
    num(e, 0x48, type);
    num(e, 0x4C, level);
    return e;
}
static void *minute(int at, void *bosses, void *prizes, float chance, const char *event) {
    void *m = make(&Minute);
    num(m, 0xDC, at);
    set(m, 0x178, bosses);
    if (prizes) {
        void *t = make(&Treasure);
        set(t, 0x10, list(3, (float[]){3, 10, chance}, 4));
        set(t, 0x20, prizes);
        set(m, 0x180, t);
    }
    if (event) {
        void *e = make(&Event);
        set(e, 0x10, text(event));
        set(m, 0x198, OBJECTS(e));
    }
    return m;
}

static void build(void) {
    GM.statics = calloc(1, 64);
    Factory.statics = calloc(1, 64);
    if (is("menu")) return; // the class is there, no run has been made yet
    void *game = make(&Manager), *hero = make(&Hero), *weapons = make(&Equipped), *passives = make(&Equipped), *stage = make(&Stage), *data = make(&Data), *options = make(&Options), *save = make(&Save), *page = make(&Page), *view = make(&View);
    set(GM.statics, 0, game);
    set(game, 0x90, options);
    set(game, 0xB8, stage);
    set(game, 0x108, data);
    set(game, 0x340, OBJECTS(hero));
    set(game, 0x3E8, page);
    *(float *)((char *)game + 0x4C8) = is("odd") ? -5.0f : 612.9f;
    set(hero, 0xC0, weapons);
    set(hero, 0xC8, passives);
    num(hero, 0x264, 34);
    num(hero, 0x2F4, 5);
    num(hero, 0x2FC, 1);
    num(hero, 0x2F8, 6);
    void *gone = held(KNIFE, 3);
    set(gone, 0x10, NULL); // destroyed, only the shell is left
    set(weapons, 0x28, OBJECTS(held(WHIP, 8), gone, held(AXE, is("odd") ? -3 : 5)));
    set(passives, 0x28, OBJECTS(held(HEART, 2)));
    num(stage, 0x40, 11);
    num(stage, 0x44, 10);
    void *mods = make(&Mods);
    set(stage, 0x2A8, mods);
    yes(mods, 0x10), *(float *)((char *)mods + 0x14) = 1800;
    yes(mods, 0x60), *(float *)((char *)mods + 0x64) = 2;
    if (is("run")) yes(save, 0x62);
    set(options, 0x50, save);
    set(options, 0x80, make(&Save)); // there, but no adventure is chosen in it
    *(float *)((char *)save + 0x98) = 1234.5f;
    num(save, 0xA4, 5678);
    set(save, 0x198, NUMBERS(WHIP, TEAR));

    struct table all = table(), stages = table();
    weapon(&all, WHIP, "Whip", "Whip.png", 8, TEAR);
    entry(&all, -1, 99, (void *)8); // a freed entry; its pointer must never be followed
    weapon(&all, AXE, "Axe \"\\", "Axe.png", 8, SPIRAL);
    yes(weapon(&all, HEART, "Hollow Heart", "HeartBlack.png", 5, 0), 0x101);
    yes(weapon(&all, CANDLE, "Candelabrador", NULL, 5, 0), 0x101);
    void *silver = weapon(&all, SILVER, "Silver Ring", "Silver.png", 9, 0);
    yes(silver, 0x101);
    yes(silver, 0x61);
    void *tear = weapon(&all, TEAR, "Bloody Tear", "Tear.png", 1, 0), *spiral = weapon(&all, SPIRAL, "Death Spiral", "Spiral.png", 1, 0), *secret = weapon(&all, SECRET, "Secret", "Secret.png", 1, 0), *box = weapon(&all, BOX, "Box", "Box.png", 1, 0), *corridor = weapon(&all, CORRIDOR, "Infinite Corridor", "Corridor.png", 1, 0);
    yes(tear, 0x60), yes(spiral, 0x60), yes(secret, 0x60), yes(box, 0x60), yes(corridor, 0x60);
    set(tear, 0x68, NUMBERS(WHIP)), set(tear, 0x70, NUMBERS(HEART));
    set(spiral, 0x68, NUMBERS(AXE)), set(spiral, 0x70, NUMBERS(CANDLE));
    set(secret, 0x68, NUMBERS(KNIFE)), yes(secret, 0x11);
    set(corridor, 0x68, NUMBERS(KNIFE)), set(corridor, 0x78, NUMBERS(SILVER));
    set(data, 0x38, is("loading") ? NULL : all.object);

    void *first = minute(0, OBJECTS(NULL), NULL, 0, NULL);
    set(first, 0x20, text("Mad Forest"));
    entry(&stages, 1, 4, OBJECTS(minute(0, NULL, NULL, 0, NULL)));
    entry(&stages, 1, 11, OBJECTS(first, minute(3, PAIRS({1, 50}), PAIRS({1, 4}, {1, 5}), 100, "BAT_SWARM"), minute(8, PAIRS({1, 51}), NULL, 0, NULL), minute(10, PAIRS({1, 52}, {1, 0}), PAIRS({0, 0}, {1, 6}), 30, "FLOWER_WALL")));
    set(data, 0x30, stages.object);

    set(Factory.statics, 0x10, ring(1, (int[]){TEAR}));
    set(Factory.statics, 0x18, ring(0, NULL));
    set(Factory.statics, 0x20, PAIRS({AXE, 100}, {HEART, 90}, {CANDLE, 100}));

    set(page, 0x70, view);
    num(view, 0xF4, is("levelup") ? 0 : 1);
    void *axe = make(&Card), *limit = make(&Card), *coin = make(&Card), *blank = make(&Card), *extra = make(&Limit), *gold = make(&Item);
    set(axe, 0xF0, spiral);
    num(axe, 0x100, AXE);
    num(extra, 0x14, WHIP);
    set(limit, 0xF0, tear);
    set(limit, 0x118, extra);
    yes(limit, 0x138);
    set(gold, 0x10, text("Coin Bag"));
    set(coin, 0x128, gold);
    set(page, 0x238, OBJECTS(axe, limit, coin, blank));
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
static const char *image_name(void *i) { return i == &image ? "VampireSurvivors.Runtime.dll" : "VampireSurvivors.Runtime.Extras.dll"; }
static void *class_named(void *i, const char *space, const char *name) {
    if (i != &image || strcmp(space, "VampireSurvivors.Framework")) return NULL;
    return !strcmp(name, "GM") ? &GM : !strcmp(name, "LevelUpFactory") && !is("renamed") ? &Factory : NULL;
}
static void *field_named(void *klass, const char *name) {
    if (is("renamed") && (!strcmp(name, "_level") || !strcmp(name, "m_visibility") || !strcmp(name, "_maxWeaponBonus") || !strcmp(name, AUTO("hidden")) || !strcmp(name, AUTO("eventType")))) return NULL;
    struct klass *k = klass;
    for (int i = 0; i < 20 && k->fields[i].name; i++)
        if (!strcmp(k->fields[i].name, name)) return &k->fields[i];
    return NULL;
}
static size_t field_offset(void *field) { return ((struct field *)field)->at; }
static void *static_data(void *klass) { return ((struct klass *)klass)->statics; }
static void *class_of(void *object) { return *(void **)object; }
static void *thread(void) { return &image; }
static const uint16_t *chars(void *string) { return (uint16_t *)((char *)string + 0x14); }
static int32_t length(void *string) { return *(int32_t *)((char *)string + 0x10); }

static void show(int turn) {
    static struct text out;
    printf("stage %d - \n", reader_stage());
    for (int t = 0; t < TOPICS; t++) {
        if (!reader_due(t, turn, turn > 1)) continue;
        enum result result = reader_read(t, &out);
        printf("%s %d %s %s\n", topic_names[t], result, reader_missing() ? reader_missing() : "-", out.s);
    }
}

int main(int argc, char **argv) {
    situation = argc > 1 ? argv[1] : "run";
    const struct il2cpp functions = {domain_get, assemblies, image_of, image_name, class_named, field_named, field_offset, static_data, class_of, thread, chars, length};
    build();
    reader_start(&functions);
    show(1);
    if (is("over")) { // back in the menu: Unity has destroyed the game object, the shell is still referenced
        set(*(void **)GM.statics, 0x10, NULL);
        show(2);
    }
    if (is("reroll")) {
        void *game = *(void **)GM.statics;
        set(Factory.statics, 0x20, PAIRS({AXE, 100}, {CANDLE, 100}));
        show(2);
        set(game, 0x10, NULL);
        show(4);
        set(game, 0x10, game);
        show(6);
    }
    if (is("run")) show(3); // the big tables are not read again
    for (const char *odd; (odd = reader_rejected());) printf("rejected 1 - %s\n", odd);
    return 0;
}
