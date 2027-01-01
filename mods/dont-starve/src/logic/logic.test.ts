import { describe, expect, test } from "vitest";
import { DISHES } from "../data/dishes.ts";
import type { DishInfo, Item, Me, Recipe, Time } from "../protocol.ts";
import { lowHealth, nextThing, plainState } from "./advice.ts";
import { howLong, minutes, nextUp, segments, untilNight } from "./clock.ts";
import { countOf, lightCheck, workbench } from "./craft.ts";
import { resultOf, whatToCook, cookingKey } from "./crockpot.ts";
import { larder, bestFor, daysOfFood, freshness, spoilingFirst } from "./food.ts";
import { seasonView, winterList } from "./season.ts";

const item = (id: string, more: Partial<Item> = {}): Item => ({ id, name: id, where: "bag", n: 1, ...more });
const dusk: Time = {
  day: 14,
  phase: "dusk",
  left: 70,
  daySegs: 10,
  duskSegs: 4,
  nightSegs: 2,
  place: "surface",
  season: "summer",
  seasonLeft: 12,
  seasonDay: 8,
};
const day: Time = { ...dusk, phase: "day", left: 200 };
const torch: Recipe = {
  id: "torch",
  name: "Torch",
  needs: [
    { id: "cutgrass", name: "Cut Grass", n: 2 },
    { id: "twigs", name: "Twigs", n: 2 },
  ],
};
const well = { health: 150, maxHealth: 150, hunger: 120, maxHunger: 150, sanity: 200, maxSanity: 200, warmth: 30 };

describe("clock", () => {
  test("times in words", () => {
    expect([minutes(70), minutes(5), minutes(-1)]).toEqual(["1:10", "0:05", "0:00"]);
    expect([howLong(576), howLong(480), howLong(200), howLong(5760), howLong(5)]).toEqual(["1.2 days", "1 day", "3 min", "12 days", "1 min"]);
  });
  test("what is next", () => {
    expect(nextUp(dusk)).toEqual({ label: "Night in", seconds: 70 });
    expect(nextUp({ ...dusk, place: "caves" })).toBeUndefined();
    expect(untilNight(day)).toBe(320);
    expect(untilNight({ ...dusk, phase: "night" })).toBeUndefined();
  });
  test("no countdown in a world with one phase", () => {
    expect(nextUp({ ...day, daySegs: 16, duskSegs: 0, nightSegs: 0 })).toBeUndefined();
    expect(nextUp({ ...dusk, daySegs: 0, duskSegs: 16, nightSegs: 0 })).toBeUndefined();
    expect(nextUp({ ...dusk, phase: "night", daySegs: 0, duskSegs: 0, nightSegs: 16 })).toBeUndefined();
    expect(nextUp({ ...dusk, phase: "night" })).toEqual({ label: "Dawn in", seconds: 70 });
  });
  test("16 parts or nothing", () => {
    expect(segments(dusk)).toHaveLength(16);
    expect(segments({ ...dusk, nightSegs: undefined })).toBeUndefined();
    expect(segments({ ...dusk, nightSegs: 5 })).toBeUndefined();
  });
});

describe("season", () => {
  test("a season not lived through yet is marked", () => {
    expect(seasonView({ ...day, day: 14, seasonDay: 13.8, seasonLeft: 6.2 })).toEqual({ now: "Summer", left: 7, next: "winter", nextSeen: false });
    expect(seasonView({ ...day, day: 50, seasonDay: 14.4, seasonLeft: 5.6 })?.nextSeen).toBe(true);
  });
  test("no promises for fixed or unknown seasons, nothing in caves", () => {
    expect(seasonView({ ...day, seasonLeft: undefined, seasonFixed: true })).toEqual({ now: "Summer", nextSeen: false });
    expect(seasonView({ ...day, season: "autumn" })).toEqual({ now: "Autumn", nextSeen: false });
    expect(seasonView({ ...day, place: "caves" })).toBeUndefined();
  });
  test("an expansion has other seasons in between, so none is promised", () => {
    expect(seasonView({ ...day, season: "winter" }, true)).toEqual({ now: "Winter", nextSeen: false });
    expect(seasonView(day, true)).toEqual({ now: "Summer", nextSeen: false });
  });
  test("packing list counts what you wear and picks the hat you have", () => {
    const list = winterList([item("winterhat", { where: "worn" }), item("log", { n: 12 })], [], 75);
    expect(list.map((p) => [p.id, p.have, p.want])).toEqual([
      ["heatrock", 0, 1],
      ["winterhat", 1, 1],
      ["trunkvest_winter", 0, 1],
      ["log", 12, 20],
      ["meat_dried", 0, 5],
    ]);
  });
});

describe("food", () => {
  test("days of food: what rots before its turn is not counted", () => {
    expect(daysOfFood([item("berries", { n: 30, hunger: 10, rots: 480 })], 75)).toBe(1);
    expect(daysOfFood([item("a", { n: 3, hunger: 25, rots: 4800 }), item("b", { n: 3, hunger: 25 })], 75)).toBe(2);
    expect(daysOfFood([item("late", { n: 3, hunger: 25, rots: 480 }), item("later", { n: 3, hunger: 25, rots: 960 })], 75)).toBe(2);
    expect(daysOfFood([], 75)).toBe(0);
    expect(daysOfFood([], undefined)).toBeUndefined();
  });
  test("spoiling first, stacks of a kind together", () => {
    const list = spoilingFirst([
      item("carrot", { rots: 900, hunger: 12 }),
      item("berries", { rots: 500, hunger: 9, n: 3 }),
      item("berries", { rots: 100, hunger: 9, n: 2 }),
      item("rocks"),
    ]);
    expect(list.map((i) => [i.id, i.n, i.rots, i.first])).toEqual([
      ["berries", 5, 100, 2],
      ["carrot", 1, 900, 1],
    ]);
  });
  test("the game's borders", () => expect([0.5, 0.49, 0.2].map(freshness)).toEqual(["fresh", "stale", "spoiled"]));
  test("never suggests food that hurts for hunger", () => {
    expect(bestFor([item("monstermeat", { hunger: 19, health: -20 }), item("berries", { hunger: 9, health: 0 })], "hunger")?.id).toBe("berries");
    expect(bestFor([item("berries", { hunger: 9, health: 0 })], "health")).toBeUndefined();
  });
});

describe("craft", () => {
  test("worn things are not material", () => {
    expect(countOf([item("log", { n: 2 }), item("log", { where: "worn" })], "log")).toBe(2);
  });
  test("ready, one short, later", () => {
    const axe: Recipe = { id: "axe", needs: [{ id: "twigs", n: 1 }] };
    const spear: Recipe = {
      id: "spear",
      needs: [
        { id: "rope", n: 1 },
        { id: "flint", n: 1 },
      ],
    };
    const bench = workbench([torch, axe, spear], [item("twigs", { n: 4 })]);
    expect(bench.ready.map((c) => c.recipe.id)).toEqual(["axe"]);
    expect(bench.nearly[0]).toMatchObject({ recipe: { id: "torch" }, missing: [{ id: "cutgrass", short: 2 }] });
    expect(bench.later.map((c) => c.recipe.id)).toEqual(["spear"]);
  });
  test("an empty lantern is no light", () => {
    expect(lightCheck([item("lantern", { uses: 0 })], [torch])).toMatchObject({ inUse: false, make: { recipe: { id: "torch" } } });
    expect(lightCheck([item("lantern", { uses: 0.4 }), item("torch", { where: "worn", uses: 0.5 })], [])).toMatchObject({ inUse: true, have: { id: "torch" } });
  });
});

describe("advice", () => {
  const t = (...args: Parameters<typeof nextThing>) => nextThing(...args).title;
  test("order", () => {
    expect(nextThing(well, dusk, [item("twigs", { n: 2 })], [torch])).toMatchObject({
      title: "Dark in 1:10",
      tone: "danger",
      text: "No light. Torch needs 2 Cut Grass.",
    });
    expect(t({ ...well, health: 20 }, dusk, [], [torch])).toBe("Low health");
    expect(t({ ...well, health: 20 }, { ...dusk, phase: "night" }, [], [torch])).toBe("Stay in the light");
    expect(t({ ...well, warmth: -1 }, day, [], [])).toBe("You are freezing");
    expect(t({ ...well, hounds: true }, day, [], [])).toBe("Hounds are coming");
    expect(t({ ...well, health: 0, dead: true }, day, [], [])).toBe("You are dead");
    expect(t(well, day, [], [])).toBe("All is well");
  });
  test("beside a fire the dark is no news, but hunger is", () => {
    const night: Time = { ...dusk, phase: "night" };
    const caves: Time = { ...day, place: "caves" };
    for (const dark of [night, caves]) {
      expect(t(well, dark, [], [torch])).toBe("Stay in the light");
      expect(t({ ...well, lit: true }, dark, [], [torch])).toBe("All is well");
      expect(t({ ...well, lit: true, hunger: 10 }, dark, [], [torch])).toBe("Starving soon");
      expect(t({ ...well, lit: true }, dark, [item("torch", { where: "worn", uses: 0.1 })], [])).toBe("Light running out");
    }
  });
  test("an empty stomach is starving now, not soon", () => {
    expect(t({ ...well, hunger: 0 }, day, [], [])).toBe("You are starving");
    expect(t({ ...well, hunger: 1 }, day, [], [])).toBe("Starving soon");
  });
  test("holding a good light, dusk is no news", () => expect(t(well, dusk, [item("torch", { where: "worn", uses: 0.8 })], [])).toBe("All is well"));
  test("the next season has no name before you have lived it", () => {
    expect(t(well, { ...day, day: 17, seasonDay: 16, seasonLeft: 3.5 }, [], [])).toBe("A new season in 4 days");
  });
  test("monster meat about to rot is no meal, berries are", () => {
    const monster = item("monstermeat", { rots: 100, hunger: 19, health: -20, sanity: -15 });
    expect(t(well, day, [monster], [])).toBe("All is well");
    expect(t(well, day, [monster, item("berries", { rots: 300, hunger: 9 })], [])).toBe("Eat the berries");
  });
  test("only the stack that is about to rot is counted", () => {
    const berries = (n: number, rots: number) => item("berries", { n, rots, hunger: 9 });
    expect(nextThing(well, day, [berries(30, 2800), berries(1, 100)], []).text).toBe("1 of them, rotten in 2 min.");
    expect(nextThing(well, day, [berries(4, 100), berries(3, 100)], []).text).toBe("7 of them, rotten in 2 min.");
  });
  test("a full moon is light enough, until a storm darkens it", () => {
    const moon: Time = { ...dusk, moon: "full" };
    expect(t(well, moon, [], [torch])).toBe("All is well");
    expect(t({ ...well, health: 10 }, { ...moon, phase: "night", moonlit: true }, [], [torch])).toBe("Low health");
    expect(t({ ...well, warmth: -3 }, { ...moon, phase: "night", moonlit: true }, [], [torch])).toBe("You are freezing");
    expect(t(well, { ...moon, phase: "night" }, [], [torch])).toBe("Stay in the light");
    expect(t(well, { ...moon, place: "caves" }, [], [torch])).toBe("Stay in the light");
  });
  test("with an expansion on, no next season is announced", () => {
    const late: Time = { ...day, day: 50, season: "winter", seasonDay: 13, seasonLeft: 3 };
    expect(nextThing(well, late, [], []).title).toBe("Summer in 3 days");
    expect(nextThing(well, late, [], [], true).title).toBe("All is well");
  });
  test("low health counts lost hearts", () => {
    expect(lowHealth({ health: 40, maxHealth: 110, fullHealth: 150 })).toBe(true);
    expect(lowHealth({ health: 60, maxHealth: 110, fullHealth: 150 })).toBe(false);
    expect(lowHealth({})).toBe(false);
  });
  test("missing values raise no alarm", () => expect(t({}, {}, [], [])).toBe("All is well"));
});

const TAGS: Record<string, Record<string, number>> = {
  butterflywings: { decoration: 2 },
  carrot: { veggie: 1 },
  froglegs: { meat: 0.5 },
  honey: { sweetener: 1 },
  pumpkin: { veggie: 1 },
  eggplant: { veggie: 1 },
  fish: { meat: 0.5, fish: 1 },
  twigs: { inedible: 1 },
  smallmeat: { meat: 0.5 },
  meat: { meat: 1 },
  meat_cooked: { meat: 1, precook: 1 },
  dragonfruit: { fruit: 1 },
  mandrake: { veggie: 1, magic: 1 },
  bird_egg: { egg: 1 },
  drumstick: { meat: 0.5 },
  berries: { fruit: 0.5 },
  durian: { fruit: 1, monster: 1 },
  corn: { veggie: 1 },
  butter: { fat: 1, dairy: 1 },
  monstermeat: { meat: 1, monster: 1 },
  cutlichen: { veggie: 1 },
  eel: { meat: 0.5, fish: 1 },
  ice: {},
};
const pot = (four: string) => resultOf(four.split(" ").map((as) => ({ as, cook: TAGS[as]! })));

describe("crock pot", () => {
  test.each([
    ["butterflywings carrot carrot carrot", "butterflymuffin"],
    ["froglegs carrot berries berries", "frogglebunwich"],
    ["honey honey honey berries", "taffy"],
    ["pumpkin honey honey berries", "pumpkincookie"],
    ["eggplant carrot berries berries", "stuffedeggplant"],
    ["fish twigs berries berries", "fishsticks"],
    ["honey smallmeat berries berries", "honeynuggets"],
    ["honey meat meat berries", "honeyham"],
    ["dragonfruit twigs twigs twigs", "dragonpie"],
    ["meat twigs berries berries", "kabobs"],
    ["mandrake twigs twigs twigs", "mandrakesoup"],
    ["bird_egg bird_egg meat smallmeat", "baconeggs"],
    ["meat_cooked berries berries berries", "meatballs"],
    ["meat meat meat berries", "bonestew"],
    ["bird_egg meat carrot berries", "perogies"],
    ["drumstick drumstick smallmeat berries", "turkeydinner"],
    ["carrot carrot carrot berries", "ratatouille"],
    ["berries berries berries berries", "jammypreserves"],
    ["dragonfruit durian durian twigs", "dragonpie"],
    ["fish corn berries berries", "fishtacos"],
    ["butter berries bird_egg berries", "waffles"],
    ["monstermeat monstermeat berries berries", "monsterlasagna"],
    ["twigs honey corn corn", "powcake"],
    ["cutlichen eel berries berries", "unagi"],
    ["twigs twigs twigs twigs", "wetgoop"],
  ])("%s", (four, dish) => expect(pot(four)).toEqual([dish]));
  test("a tie names every dish the pot may pick", () => {
    const fruit = { as: "pomegranate", cook: { fruit: 1 } };
    expect(resultOf([fruit, fruit, fruit, fruit]).sort()).toEqual(["fruitmedley", "jammypreserves"]);
  });
  test("all 25 dishes of the base game", () => expect(Object.keys(DISHES)).toHaveLength(25));

  const info: DishInfo[] = [
    { id: "meatballs", hunger: 62.5, health: 3, sanity: 5 },
    { id: "bonestew", hunger: 150, health: 12, sanity: 5 },
    { id: "perogies", hunger: 37.5, health: 40, sanity: 5 },
    { id: "wetgoop", hunger: 0, health: 0, sanity: 0 },
  ];
  const carry = (id: string, n: number, more: Partial<Item> = {}) => item(id, { n, cook: TAGS[id], hunger: 10, ...more });
  test("never more than you have, never wet goop", () => {
    const { now } = whatToCook([carry("meat", 1), carry("berries", 3), carry("twigs", 9)], info, []);
    expect(now.map((m) => [m.dish.id, m.parts.map((p) => `${p.n} ${p.item.id}`)])).toEqual([["meatballs", ["1 meat", "3 berries"]]]);
  });
  test("names the one thing to fetch, only for something better", () => {
    const { oneMore } = whatToCook([carry("meat", 2), carry("berries", 3)], info, [
      { id: "smallmeat", cook: TAGS.smallmeat! },
      { id: "meat", cook: TAGS.meat! },
    ]);
    expect(oneMore).toEqual([]);
    const next = whatToCook([carry("smallmeat", 1), carry("meat", 3)], info, [{ id: "bird_egg", cook: TAGS.bird_egg! }]);
    expect(next.now[0]?.dish.id).toBe("bonestew");
  });
  test("fast enough with full bags", () => {
    const bags = Object.keys(TAGS)
      .slice(0, 15)
      .map((id) => carry(id, 40));
    const from = performance.now();
    whatToCook(bags, info, [{ id: "fish", cook: TAGS.fish! }]);
    expect(performance.now() - from).toBeLessThan(250);
  });
});

describe("what the packing list still takes", () => {
  const stone = (n: number) => ({ id: "heatrock", name: "Thermal Stone", needs: [{ id: "rocks", name: "Rocks", n }] }) as unknown as Recipe;
  const rocks = [{ id: "rocks", n: 10, where: "bag" }] as unknown as Item[];
  const first = (recipes: Recipe[], items: Item[]) => winterList(items, recipes, 75)[0]!;
  test("says it can be made now", () => expect(first([stone(10)], rocks).make).toEqual([]));
  test("names what is short", () => expect(first([stone(12)], rocks).make).toEqual([{ id: "rocks", name: "Rocks", short: 2 }]));
  test("stays silent without the recipe or once it is packed", () => {
    expect(first([], rocks).make).toBeUndefined();
    expect(first([stone(10)], [...rocks, { id: "heatrock", n: 1, where: "bag" } as unknown as Item]).make).toBeUndefined();
  });
});

test("the pot is worked out again only when the answer can change", () => {
  const berries = (more: Partial<Item>) => cookingKey([item("berries", { cook: { fruit: 0.5 }, n: 3, hunger: 9, rots: 5000, ...more })]);
  expect(berries({ rots: 4990, fresh: 0.8 })).toBe(berries({}));
  for (const more of [{ n: 2 }, { rots: 900 }, { hunger: 6 }]) expect(berries(more)).not.toBe(berries({}));
});

describe("without hints", () => {
  test("says how you are, never what to do", () => {
    const axe: Item = { id: "axe", name: "Axe", where: "worn", n: 1, uses: 0.6 };
    const say = (me: Me, time: Time = {}, items: Item[] = []) => {
      const { title, text } = plainState(me, time, items);
      return [title, text];
    };
    expect(say({ health: 10, maxHealth: 150 }, { phase: "dusk", left: 20 }, [axe])).toEqual(["Dusk", "On you: Axe 60%."]);
    expect(say({ warmth: 3 }, { phase: "day" })).toEqual(["Daylight", "Nothing held or worn."]);
    expect(say({ warmth: -1 })[0]).toBe("You are freezing");
    expect(say({ hounds: true })[0]).toBe("Something growls");
    expect(say({}, { place: "caves", phase: "day" })[0]).toBe("In the caves");
    expect(say({ dead: true }, { day: 9 })[1]).toBe("You made it to day 9.");
  });
  test("food is in the order its freshness shows, what never rots last", () => {
    const food = (id: string, fresh?: number): Item => ({ id, where: "bag", n: 1, hunger: 5, ...(fresh === undefined ? {} : { fresh }) });
    expect(larder([food("a", 0.9), food("b"), food("c", 0.2), { id: "log", where: "bag", n: 1 }]).map((i) => i.id)).toEqual(["c", "a", "b"]);
  });
});
