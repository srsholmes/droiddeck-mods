import { describe, expect, test } from "vitest";
import { ahead, clock, countdown } from "./chests.ts";
import { choices } from "./choices.ts";
import { type Build, gear, type Item, type Pool, ready } from "./gear.ts";
import { recipes, todo } from "./recipes.ts";
import { gaveUp, hint, steps } from "./steps.ts";

const [WHIP, AXE, SWORD, HEART, CANDLE, RING, TEAR, SPIRAL, TWIN, SECRET, ODD, FINAL] = [1, 2, 3, 10, 11, 12, 20, 21, 22, 23, 24, 25] as const;
const [BRACELET, PAIR] = [4, 26] as const;
const list: Item[] = [
  { id: WHIP, name: "Whip", levels: 8, into: TEAR },
  { id: AXE, name: "Axe", levels: 8, into: SPIRAL },
  { id: SWORD, name: "Sword", levels: 8, into: TWIN },
  { id: HEART, name: "Heart", levels: 5, passive: true },
  { id: CANDLE, name: "Candle", levels: 5, passive: true },
  { id: RING, name: "Ring", levels: 9, passive: true, found: true },
  { id: TEAR, name: "Tear", levels: 1, evolved: true, from: [WHIP], req: [HEART] },
  { id: SPIRAL, name: "Spiral", levels: 1, evolved: true, from: [AXE], req: [CANDLE] },
  { id: TWIN, name: "Twin", levels: 1, evolved: true, from: [SWORD], max: [RING] },
  { id: SECRET, name: "Secret", levels: 1, evolved: true, hidden: true, from: [WHIP] },
  { id: ODD, name: "Odd", levels: 1, evolved: true, special: true, from: [WHIP] },
  { id: FINAL, name: "Final", levels: 1, evolved: true, from: [AXE, TEAR] },
  { id: BRACELET, name: "Bracelet", levels: 6, into: PAIR },
  { id: PAIR, name: "Pair", levels: 6, evolved: true, from: [BRACELET], req: [BRACELET], max: [BRACELET] },
];
const items = new Map(list.map((i) => [i.id, i]));
const at = (weapons: Build["weapons"], passives: Build["passives"], pool: Pool = {}, slots = 6) =>
  gear(items, { weapons, passives, weaponSlots: slots, passiveSlots: slots }, pool);
const find = (g: ReturnType<typeof at>, id: number) => recipes(g).find((r) => r.result === id);

describe("evolutions, by the game's rule", () => {
  test("ready needs the weapon at its last level, the partner at any level, and the game's own list", () => {
    expect(find(at([[WHIP, 8]], [[HEART, 1]], { primed: [TEAR] }), TEAR)?.state).toBe("ready");
    expect(find(at([[WHIP, 7]], [[HEART, 5]], { primed: [] }), TEAR)).toMatchObject({ state: "open", steps: 1 });
    expect(find(at([[WHIP, 8]], [], { primed: [TEAR] }), TEAR)?.state).toBe("open");
    // All there, but the game took the result off its list, for example because it was banished.
    expect(find(at([[WHIP, 8]], [[HEART, 1]], { primed: [] }), TEAR)?.state).toBe("blocked");
  });

  test("works from the levels alone when the game's list cannot be read", () => {
    expect(find(at([[WHIP, 8]], [[HEART, 1]]), TEAR)?.state).toBe("ready");
  });

  test("a partner that must be at its last level", () => {
    const g = at([[SWORD, 8]], [[RING, 4]], { primed: [TWIN] });
    expect(find(g, TWIN)).toMatchObject({ state: "open", steps: 5 });
    expect(todo(g, find(g, TWIN)!)).toBe("Ring: 5 levels to go");
  });

  test("lists only what a held weapon leads to, never hidden or special ones, never what is held", () => {
    expect(recipes(at([[WHIP, 1]], [[CANDLE, 1]])).map((r) => r.result)).toEqual([TEAR]);
    expect(find(at([[WHIP, 1]], [], { collected: [SECRET] }), SECRET)).toBeDefined();
    expect(recipes(at([[TEAR, 1]], [])).map((r) => r.result)).toEqual([FINAL]);
  });

  test("ready first, then the fewest steps, then what cannot come any more", () => {
    const g = at(
      [
        [AXE, 3],
        [WHIP, 8],
        [SWORD, 1],
      ],
      [[HEART, 1]],
      { primed: [TEAR], banished: [RING] },
    );
    expect(recipes(g).map((r) => [r.result, r.state])).toEqual([
      [TEAR, "ready"],
      [FINAL, "open"],
      [SPIRAL, "open"],
      [TWIN, "blocked"],
    ]);
    expect(todo(g, find(g, TWIN)!)).toBe("Ring is banished");
    expect(todo(g, find(g, SPIRAL)!)).toBe("Needs Candle");
    // An evolution can be an ingredient too. Its name stays a secret like any other.
    expect(todo(g, find(g, FINAL)!)).toBe("Needs a new evolution");
  });

  test("says when there is no slot, or when level-ups do not offer it", () => {
    const full = at([[WHIP, 8]], [[CANDLE, 1]], {}, 1);
    expect(todo(full, find(full, TEAR)!)).toBe("No free slot for Heart");
    const closed = at([[WHIP, 8]], [], { offered: [AXE] });
    expect(todo(closed, find(closed, TEAR)!)).toBe("Heart is not offered in this run");
    // Rings lie in the stage and are never offered, so that says nothing about them.
    const ring = at([[SWORD, 8]], [], { offered: [AXE] });
    expect(find(ring, TWIN)?.state).toBe("open");
  });

  test("rings from the stage and results that take their weapon's place need no free slot", () => {
    const ring = at([[SWORD, 8]], [[CANDLE, 1]], {}, 1);
    expect(find(ring, TWIN)?.state).toBe("open");
    expect(todo(ring, find(ring, TWIN)!)).toBe("Needs Ring");
    const both = at(
      [
        [WHIP, 3],
        [AXE, 1],
      ],
      [],
      {},
      2,
    );
    expect(find(both, FINAL)?.state).toBe("open");
    // Without the Whip, its result would have to start with a weapon there is no slot for.
    const full = at([[AXE, 1]], [], {}, 1);
    expect(todo(full, find(full, FINAL)!)).toBe("No free slot for a new evolution");
  });

  test("unknown slots are not full slots", () => {
    const g = gear(items, { weapons: [[WHIP, 8]], passives: [[CANDLE, 1]] });
    expect(find(g, TEAR)?.state).toBe("open");
  });
});

describe("level-up", () => {
  const card = (id: number) => ({ kind: "gear" as const, id });
  const g = at(
    [
      [WHIP, 7],
      [AXE, 2],
    ],
    [[HEART, 1]],
    { collected: [TEAR] },
  );

  test("marks the one that finishes an evolution, and names only results had before", () => {
    const [whip, candle, axe] = choices(g, [card(WHIP), card(CANDLE), card(AXE)], true);
    expect(whip).toMatchObject({ best: true, leads: "Makes Tear ready", next: { from: 7, to: 8, last: true } });
    expect(candle).toMatchObject({ best: false, leads: "Goes with your Axe: a new evolution", next: undefined });
    expect(axe).toMatchObject({ best: false, leads: "A new evolution also needs Candle" });
  });

  test("the missing partner beats one more level", () => {
    expect(choices(g, [card(AXE), card(CANDLE)], true).map((c) => c.best)).toEqual([false, true]);
  });

  test("a new weapon that evolves without a partner", () => {
    expect(choices(g, [card(BRACELET)], true)[0]).toMatchObject({ best: false, leads: "A new evolution: needs only its own last level" });
    const known = at([], [], { collected: [PAIR] });
    expect(choices(known, [card(BRACELET)], true)[0]!.leads).toBe("Pair: needs only its own last level");
  });

  test("marks nothing when nothing clearly helps, and nothing twice", () => {
    expect(choices(g, [card(AXE), { kind: "item", name: "Coin Bag" }, { kind: "limit", id: WHIP }], true).some((c) => c.best)).toBe(false);
    expect(choices(g, [card(CANDLE), card(CANDLE)], true).some((c) => c.best)).toBe(false);
  });
});

describe("what comes", () => {
  const chests = {
    stage: 0,
    minutes: [
      { at: 0 },
      { at: 3, bosses: 1, evolves: false, events: ["BAT_SWARM"] },
      { at: 8, bosses: 1 },
      { at: 9, events: ["STALKER"] },
      { at: 10, bosses: 1, evolves: true, events: ["FLOWER_WALL"] },
    ],
  };
  const run = { on: true, stage: 0, time: 508, minute: 8 };

  test("counts down to the next chest that can evolve and leaves out what it cannot name", () => {
    expect(ahead(run, chests)).toEqual({
      next: { at: 10, now: false, inSeconds: 92 },
      coming: [{ at: 10, now: false, evolves: true, events: ["You get surrounded"] }],
    });
    expect(ahead({ ...run, time: 610, minute: 10 }, chests)?.next).toEqual({ at: 10, now: true, inSeconds: undefined });
    expect(ahead({ ...run, time: 700, minute: 11 }, chests)).toEqual({ next: undefined, coming: [] });
  });

  test("no countdown when the stage's clock runs differently", () => {
    expect(ahead({ ...run, minute: 2 }, chests)?.next).toEqual({ at: 10, now: false, inSeconds: undefined });
  });

  test("Endless: the plan starts again, on the clock of the whole run", () => {
    const plan = {
      stage: 0,
      minutes: [
        { at: 0 },
        { at: 1, bosses: 1, evolves: true, chance: 30 },
        { at: 10, bosses: 1, evolves: true, chance: 100 },
        { at: 29, bosses: 1, evolves: true, chance: 100 },
        { at: 30, events: ["CYCLE_COMPLETE"] },
        { at: 31, bosses: 1, evolves: true, chance: 100 },
      ],
    };
    const endless = { on: true, stage: 0, cycle: 30 };
    const times = (r: Parameters<typeof ahead>[0]) => ahead(r, plan)?.coming.map((m) => m.at);
    expect(times({ ...endless, cycles: 0, time: 1700, minute: 28 })).toEqual([29, 31, 40]);
    // The game's own minute is 0 for the first minute of a round.
    const again = { ...endless, cycles: 1, time: 1810, minute: 0 };
    expect(times(again)).toEqual([31, 40, 59]);
    expect(ahead(again, plan)?.next).toEqual({ at: 31, now: false, inSeconds: 50, maybe: true, sure: 40 });
    expect(ahead({ ...again, time: 1870, minute: 31 }, plan)?.next).toMatchObject({ at: 31, now: true, sure: 40 });
    expect(times({ ...endless, cycles: 2, time: 3700, minute: 61 })).toEqual([61, 70, 89]);
    expect(ahead({ ...again, time: undefined }, plan)).toBeUndefined();
    // Not endless: the run ends with the plan.
    expect(times({ on: true, stage: 0, time: 1700, minute: 28 })).toEqual([29, 31]);
  });

  test("a chest that may not drop is not promised, and the next certain one is named", () => {
    const plan = {
      stage: 0,
      minutes: [
        { at: 12, bosses: 1, evolves: true, chance: 50 },
        { at: 13, bosses: 1, evolves: false, chance: 100 },
        { at: 14, bosses: 1, evolves: true, chance: 100 },
      ],
    };
    const next = (time: number, p = plan) => ahead({ on: true, stage: 0, time, minute: Math.floor(time / 60) }, p)?.next;
    expect(next(725)).toEqual({ at: 12, now: true, maybe: true, sure: 14 });
    expect(next(845)).toEqual({ at: 14, now: true, sure: undefined });
    expect(
      next(845, { ...plan, minutes: [...plan.minutes, { at: 15, bosses: 1, evolves: true, chance: 50 }, { at: 16, bosses: 1, evolves: true, chance: 100 }] }),
    ).toEqual({
      at: 14,
      now: true,
      sure: 16,
    });
    expect(next(800)).toEqual({ at: 14, now: false, inSeconds: 40 });
    expect(next(725, { ...plan, minutes: plan.minutes.slice(0, 2) })).toEqual({ at: 12, now: true, maybe: true });
  });

  test("knows nothing without the stage's plan, or with another stage's", () => {
    expect(ahead(run, undefined)).toBeUndefined();
    expect(ahead({ ...run, stage: 4 }, chests)).toBeUndefined();
    expect(ahead({ on: true }, chests)).toBeUndefined();
  });

  test("clocks", () => {
    expect([clock(9), clock(3725), countdown(92)]).toEqual(["00:09", "62:05", "1:32"]);
  });
});

test("the steps light up one by one", () => {
  expect(steps("waiting", 3).map((s) => s.state)).toEqual(["now", "later", "later", "later"]);
  expect(steps("connected", 3).map((s) => s.state)).toEqual(["done", "done", "done", "now"]);
  expect(hint(1, true)).toMatch(/switched itself off/);
  expect([hint(1), hint(2), hint(3)].map((h) => h.split(" ")[0])).toEqual(["The", "Waiting", "Start"]);
});

test("the game's list of results is not believed once the game part has given up on it", () => {
  const hello = { mod: "0.1.3", stage: 4, off: ["pool: it kept failing"] };
  expect([gaveUp(hello, "pool"), gaveUp({ ...hello, off: ["pool: LevelUpFactory"] }, "pool"), gaveUp(undefined, "pool")]).toEqual([true, false, false]);
});

describe("the ready list around a chest", () => {
  const held: Build = { weapons: [[WHIP, 8]], passives: [[HEART, 1]] };
  const start = ready(undefined, held, { primed: [TEAR, SPIRAL] });

  test("what the game took off stays until the build changes, also when the list is sent again", () => {
    const open = ready(start, held, { primed: [SPIRAL] });
    expect(open.primed).toEqual([SPIRAL, TEAR]);
    const again = ready(open, held, { primed: [SPIRAL] });
    expect(again.primed).toEqual([SPIRAL, TEAR]);
    expect(ready(again, { ...held, weapons: [[TEAR, 1]] }, again.pool).primed).toEqual([SPIRAL]);
  });

  test("a banished result goes at once", () => {
    expect(ready(start, held, { primed: [SPIRAL], banished: [TEAR] }).primed).toEqual([SPIRAL]);
  });

  test("without the game's list nothing is made up", () => {
    expect(ready(start, held, undefined).primed).toBeUndefined();
    expect(ready(start, held, {}).primed).toBeUndefined();
  });
});
