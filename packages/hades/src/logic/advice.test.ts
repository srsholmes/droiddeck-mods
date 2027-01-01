import { expect, test } from "vitest";
import { fightView, nextBoss } from "./bosses.ts";
import { buildList, chooseGoal, reason } from "./combos.ts";
import { judgeDoors, mostUsefulFirst } from "./doors.ts";
import { judgeOffer } from "./offer.ts";
import { Build, progress, reachable } from "./rules.ts";
import { advice, build, game, rules, run } from "./sample.ts";
import type { Advice, Guide } from "../game.ts";
import type { BossState, Exit, Offer, Option, Run } from "../protocol.ts";

const held = (...ids: string[]) => new Set(ids);

test("requirements count like the game: one, two, or one from every set, whichever is nearest", () => {
  expect(progress({ OneOf: ["a", "b"] }, held("b")).met).toBe(true);
  expect(progress({ TwoOf: ["a", "b", "c"] }, held("a")).missing).toBe(1);
  expect(progress({ OneFromEachSet: [["a"], ["b", "c"]] }, held("c")).missing).toBe(1);
  expect(progress({ OneOf: ["x"], OneFromEachSet: [["a"], ["b"]] }, held("x")).met).toBe(true);
  expect(progress({}, held()).met).toBe(false);
});

test("a goal is out of reach when its slot is taken, its god is unmet or the run is full of gods", () => {
  expect(build(["ZeusAttack", "WaveCast"]).isPossible("Storm")).toBe(true);
  expect(build(["AresAttack", "SunSprint"]).isPossible("Dawn")).toBe(false);
  expect(build(["ZeusAttack"]).isPossible("War")).toBe(false);
  expect(build(["ZeusAttack"], { gods: ["Zeus", "Hera", "Hestia", "Apollo"] }).isPossible("Storm")).toBe(false);
  expect(build(["ZeusAttack"], { gods: ["Zeus", "Hera", "Hermes", "Apollo"] }).isPossible("Storm")).toBe(true);
});

test("the game's own word wins when it says a boon cannot be offered", () => {
  expect(build(["ZeusAttack", "WaveCast"], { eligible: { Storm: false } }).isPossible("Storm")).toBe(false);
});

test("goal: the pin first, then the guide for the weapon, then the nearest", () => {
  expect(chooseGoal(game, build([], { pins: ["Dawn"], weapon: "Staff" }))).toMatchObject({ id: "Dawn", from: "pin" });
  const guide = chooseGoal(game, build(["WaveCast"], { weapon: "Staff" }))!;
  expect(guide).toMatchObject({ id: "Storm", from: "guide", missing: 1, gods: ["Zeus"], slots: ["Melee"], also: ["SunSprint"], why: "Because" });
  expect(guide.steps.map((s) => [s.id, s.status])).toEqual([
    ["ZeusAttack", "next"],
    ["WaveCast", "have"],
  ]);
  expect(chooseGoal(game, build(["SunSprint"]))).toMatchObject({ id: "Dawn", from: "nearest" });
  expect(chooseGoal(game, build([]))).toBeUndefined();
});

/** A guide combo that needs three boons, two Duos that need two, and one that needs four. */
const many = {
  advice: { ratings: {}, guides: [{ ...advice.guides[0]!, goals: ["Wide"], want: ["W1", "W2", "W3"] }] },
  build: (held: string[], more: Partial<Run> = {}) =>
    new Build(
      {
        gods: Object.fromEntries(["Poseidon", "Zeus", "Apollo", "Hera", "Demeter"].map((g) => [g, { met: true }])),
        traits: {
          W1: { god: "Poseidon" },
          W2: { god: "Poseidon" },
          W3: { god: "Poseidon" },
          Sun: { name: "Sun", god: "Apollo" },
          Sun2: { god: "Apollo" },
          Queen: { name: "Queen", god: "Hera" },
          Bolt: { god: "Zeus" },
          Ice: { god: "Demeter" },
          Wide: { god: "Poseidon", kind: "legendary" },
          Gold: { name: "Gold", gods: ["Apollo", "Hera"], kind: "duo" },
          Amber: { name: "Amber", gods: ["Apollo", "Zeus"], kind: "duo" },
          Full: { gods: ["Apollo", "Demeter"], kind: "duo" },
        },
        req: {
          Wide: { OneFromEachSet: [["W1"], ["W2"], ["W3"]] },
          Gold: { OneFromEachSet: [["Sun"], ["Queen"]] },
          Amber: { OneFromEachSet: [["Sun"], ["Bolt"]] },
          Full: { OneFromEachSet: [["Sun"], ["Sun2"], ["Ice"]] },
        },
      },
      run(held, { weapon: "Staff", ...more }),
    ),
};

test("goal: the boons in hand beat a guide that is far away", () => {
  const goal = (held: string[], more?: Partial<Run>) => chooseGoal(many, many.build(held, more))!;
  // A Poseidon combo with nothing of it held, while other combos are one boon away.
  expect(goal(["Sun"])).toMatchObject({ id: "Amber", from: "nearest", missing: 1 });
  expect(goal([])).toMatchObject({ id: "Wide", from: "guide" }); // the start of a run
  expect(goal(["Sun", "W1"])).toMatchObject({ id: "Wide", from: "guide", missing: 2 }); // one further, and begun
  expect(goal(["W1"])).toMatchObject({ id: "Wide", from: "guide" }); // nothing else is nearer
});

test("goal: among equally near ones the one with more in hand, then the stronger, then gods already met, then the last one", () => {
  const goal = (held: string[], more?: Partial<Run>, previous?: string, ratings: Advice["ratings"] = {}) =>
    chooseGoal({ advice: { ratings, guides: many.advice.guides } }, many.build(held, { weapon: "Other", ...more }), previous)!.id;
  expect(goal(["Sun", "Sun2"])).toBe("Full");
  expect(goal(["Sun"], {}, undefined, { Gold: { tier: "A", why: "Strong" } })).toBe("Gold");
  expect(goal(["Sun"], { gods: ["Apollo", "Hera"] })).toBe("Gold");
  expect(goal(["Sun"], {}, "Gold")).toBe("Gold");
  expect(goal(["Sun"])).toBe("Amber");
});

/** Both games have Legendary boons that one other boon of their god opens. The lists are the games' own, shortened. */
const oneBoonLegendaries = {
  "Hades II": { id: "TimeStopLastStandBoon", god: "Hermes", opens: ["HermesWeaponBoon", "SorcerySpeedBoon"] },
  Hades: { id: "ZeusChargedBoltTrait", god: "Zeus", opens: ["ZeusBonusBounceTrait", "ZeusBoltAoETrait"] },
};
test.each(Object.entries(oneBoonLegendaries))("goal: a Legendary that one boon opens never takes over the combo (%s)", (_, { id, god, opens }) => {
  const from = many.build([]).rules;
  const rules = {
    gods: { ...from.gods, [god]: { met: true } },
    traits: { ...from.traits, ...Object.fromEntries(opens.map((o) => [o, { god }])), [id]: { name: "Easy", god, kind: "legendary" } },
    req: { ...from.req, [id]: { OneOf: opens } },
  };
  const at = (held: string[], more: Partial<Run> = {}) => new Build(rules, run(held, { weapon: "Staff", ...more }));
  const goal = (held: string[], more?: Partial<Run>) => chooseGoal(many, at(held, more));
  const [taken] = opens as [string];
  expect(goal([taken, "Sun"], { gods: ["Apollo", "Hera"] })).toMatchObject({ id: "Gold", from: "nearest", missing: 1, gods: ["Hera"] });
  expect(goal([taken, "W1", "W2"])).toMatchObject({ id: "Wide", from: "guide" });
  expect(goal([taken])).toMatchObject({ id: "Wide", from: "guide" });
  expect(goal([taken], { weapon: "Other" })).toBeUndefined();
  expect(goal([taken, "Sun"], { pins: [id] })).toMatchObject({ id, from: "pin", met: true });
  // It stays in the list, and the door that finishes the combo is the best one.
  const b = at([taken, "Sun"], { gods: ["Apollo", "Hera"] });
  expect(buildList(b, chooseGoal(many, b)).met).toEqual([id]);
  const doors = judgeDoors(many, b, chooseGoal(many, b), { exits: [exit({ god }), exit({ id: "2", god: "Hera" })] });
  expect(doors.map((d) => d.best)).toEqual([false, true]);
});

test("goal: says why in plain words", () => {
  const why = (held: string[], more?: Partial<Run>) => {
    const b = many.build(held, more);
    return reason(b, chooseGoal(many, b)!);
  };
  expect(why([])).toEqual({ title: "A good start for this weapon" });
  expect(why([], { pins: ["Gold"] })).toEqual({ title: "You pinned this" });
  expect(why(["Sun"], { gods: ["Apollo", "Hera"] })).toEqual({ title: "Closest to your boons", text: "You have Sun, needs one from Hera" });
  expect(why(["Sun", "Queen"])).toEqual({ title: "Closest to your boons", text: "You have Sun and Queen, that is all it needs" });
  // Beach Ball asks for the same boon twice, in two of its lists.
  const twice = new Build(
    { gods: {}, traits: { A: { name: "A" }, B: { name: "B" }, X: { kind: "duo" } }, req: { X: { OneFromEachSet: [["A"], ["B"], ["A"]] } } },
    run(["A", "B"]),
  );
  expect(chooseGoal({ advice: { ratings: {}, guides: [] } }, twice)!.steps.map((s) => s.id)).toEqual(["A", "B"]);
  expect(why(["W1"]).title).toBe("Suits this weapon and your boons");
});

test("unmet gods are never named", () => {
  expect(reachable(build(["ZeusAttack"])).map((r) => r.id)).not.toContain("War");
  expect(buildList(build(["ZeusAttack", "SunSprint"])).met).toEqual(["Dawn"]);
});

const offer = (options: Partial<Option>[], more: Partial<Offer> = {}): Offer => ({ open: true, kind: "boon", options: options as Option[], ...more });

test("offer: the boon that opens the combo is best, one that breaks it is a warning", () => {
  const b = build(["WaveCast"], { weapon: "Staff" });
  const [strike, cast, sprint] = judgeOffer(
    game,
    b,
    chooseGoal(game, b),
    offer([{ id: "ZeusAttack" }, { id: "SparkCast", replaces: "WaveCast" }, { id: "SunSprint" }]),
  );
  expect(strike).toMatchObject({ text: "Unlocks Storm", tone: "good", best: true });
  expect(cast).toMatchObject({ text: "Avoid: loses Storm", tone: "bad", best: false });
  expect(sprint).toMatchObject({ text: "Suits this Aspect", tone: "good", best: false });
});

test("offer: no pick is named without a reason, and unknown boons get no made-up verdict", () => {
  const verdicts = judgeOffer(game, build([]), undefined, offer([{ id: "NewHammer" }, { id: "Other", blocked: true }], { kind: "hammer" }));
  expect(verdicts.map((v) => [v.text, v.best])).toEqual([
    ["", false],
    ["Cannot be chosen", false],
  ]);
  expect(judgeOffer(game, build([]), undefined, offer([]))).toEqual([]);
});

test("offer: poms and chaos", () => {
  const b = build(["WaveCast"], { weapon: "Staff" });
  expect(judgeOffer(game, b, chooseGoal(game, b), offer([{ id: "WaveCast", oldLevel: 1, level: 2 }], { kind: "pom" }))[0]).toMatchObject({
    text: "Gains the most from levels",
    note: "Level 1 to 2",
    best: false, // the only one: nothing to pick
  });
  expect(judgeOffer(game, b, undefined, offer([{ id: "x", curseName: "Slow" }], { kind: "chaos" }))[0]!.text).toBe("First: Slow");
  expect(judgeOffer(game, b, undefined, offer([{ id: "x", curseName: "Slow", curseText: "You move 40% slower" }], { kind: "chaos" }))[0]!.text).toBe(
    "First: You move 40% slower",
  );
});

const exit = (e: Partial<Exit>): Exit => ({ id: "1", hidden: false, elite: false, also: [], ...e });

test("doors: marks the god that can finish the combo, and keeps hidden doors hidden", () => {
  const b = build(["WaveCast"], { weapon: "Staff" });
  const doors = judgeDoors(game, b, chooseGoal(game, b), {
    exits: [exit({ god: "Apollo" }), exit({ id: "2", god: "Zeus" }), exit({ id: "3", hidden: true, god: "Zeus" })],
  });
  expect(doors.map((d) => [d.title, d.text, d.best])).toEqual([
    ["Apollo", "Can offer Sun Sprint", false],
    ["Zeus", "Can unlock Storm", true],
    ["Unknown", undefined, false],
  ]);
});

test("doors: one door is no choice, and a reward we do not know keeps the game's name", () => {
  const b = build(["WaveCast"], { weapon: "Staff" });
  expect(judgeDoors(game, b, chooseGoal(game, b), { exits: [exit({ god: "Zeus" })] })[0]!.best).toBe(false);
  expect(judgeDoors(game, b, undefined, { exits: [exit({ reward: "NewThing", name: "Shiny" }), exit({ reward: "Other" })] }).map((d) => d.title)).toEqual([
    "Shiny",
    "Reward",
  ]);
});

test("doors: a reward says what it is for, but a hard fight or a combo comes first", () => {
  const b = build(["WaveCast"], { weapon: "Staff" });
  const text = (e: Partial<Exit>) => judgeDoors(game, b, chooseGoal(game, b), { exits: [exit(e)] })[0]!.text;
  expect(text({ reward: "LockKeyDrop", name: "Keys" })).toBe("Opens weapons and Mirror talents");
  expect(text({ reward: "LockKeyDrop", name: "Keys", kind: "miniboss" })).toBe("Tough fight");
  expect(text({ reward: "LockKeyDrop", name: "Keys", kind: "challenge" })).toBe("Challenge");
  expect(text({ reward: "TrialUpgrade", god: "Chaos", kind: "chaos" })).toBe("Costs health. A curse first, then a boon");
  expect(text({ reward: "Devotion", god: "Hera", also: [{ god: "Hestia" }] })).toBe("Pick one, the other attacks");
  expect(text({ reward: "Devotion", god: "Hera", also: [{ god: "Zeus" }] })).toBe("Can unlock Storm");
  expect(text({ kind: "story" })).toBe("They may have something for you");
  expect(text({ kind: "miniboss" })).toBeUndefined(); // it is the title already
});

test("next boss: only the one the game names, so an unmet boss is never given away", () => {
  expect(nextBoss(game, run([], { biome: "F" }))).toBeUndefined();
  expect(nextBoss(game, run([], { biome: "G" }))).toBeUndefined();
  expect(nextBoss(game, run([], { biome: "G", nextBoss: "Right" }))?.id).toBe("Right");
});

const boss = (b: Partial<BossState>): BossState => ({ id: "Witch", frac: 1, marks: [0.5], immune: false, ...b });

test("fight: tips follow the health marks, and disappear when the marks are not the ones they were written for", () => {
  expect(fightView(game, { list: [boss({ frac: 0.51 })] })).toMatchObject({ moves: [{ name: "Swing" }], next: { at: 50, text: "Two" } });
  expect(fightView(game, { list: [boss({ frac: 0.5 })] })).toMatchObject({ moves: [], next: undefined });
  expect(fightView(game, { list: [boss({ marks: [0.7, 0.3] })] })).toMatchObject({ moves: [], next: { at: 70, text: undefined } });
  expect(fightView(game, { list: [] })).toBeUndefined();
});

test("goals: all empty places must fit in the same run", () => {
  const met = Object.fromEntries(["Zeus", "Poseidon", "Apollo", "Hera"].map((g) => [g, { met: true }]));
  const possible = (held: string[], more: Partial<Run> = {}) =>
    new Build(
      {
        gods: met,
        traits: {
          A: { god: "Zeus", slot: "Melee" },
          B: { god: "Poseidon", slot: "Melee" },
          C: { god: "Poseidon", slot: "Rush" },
          D: { god: "Zeus" },
          Same: { gods: ["Zeus", "Poseidon"], kind: "duo" },
          Free: { gods: ["Zeus", "Poseidon"], kind: "duo" },
          Two: { god: "Zeus", kind: "legendary" },
        },
        req: { Same: { OneFromEachSet: [["A"], ["B"]] }, Free: { OneFromEachSet: [["A"], ["B", "C"]] }, Two: { TwoOf: ["A", "D"] } },
      },
      run(held, more),
    );
  expect(possible([]).isPossible("Same")).toBe(false); // both want the same slot
  expect(possible([]).isPossible("Free")).toBe(true);
  expect(possible([], { maxGods: 1 }).isPossible("Free")).toBe(false); // two new gods, room for one
  expect(possible([], { maxGods: 2, gods: ["Hera"] }).isPossible("Free")).toBe(false);
  expect(possible([], { maxGods: 2, gods: ["Zeus"] }).isPossible("Free")).toBe(true);
  expect(possible([]).isPossible("Two")).toBe(true);
  expect(possible(["B"]).isPossible("Two")).toBe(false); // the slot is taken, so only one of the two is left
});

test("goal: the picks for its empty places never share a slot", () => {
  const traits = {
    Strike: { god: "Zeus", slot: "Melee" },
    Flourish: { god: "Zeus", slot: "Secondary" },
    Ice: { god: "Demeter", slot: "Melee" },
    Frost: { god: "Demeter", slot: "Ranged" },
    Root: { gods: ["Zeus", "Demeter"], kind: "duo" },
    Pair: { god: "Zeus", kind: "legendary" },
  };
  const req = {
    Root: {
      OneFromEachSet: [
        ["Strike", "Flourish"],
        ["Ice", "Frost"],
      ],
    },
    Pair: { TwoOf: ["Strike", "Ice", "Frost"] },
  };
  const steps = (pin: string, gods: string[] = [], guides: Guide[] = []) =>
    chooseGoal({ advice: { ratings: {}, guides } }, new Build({ gods: {}, traits, req }, run([], { weapon: "Staff", pins: [pin], gods })))!.steps.map((s) => [
      s.id,
      s.status,
    ]);
  expect(steps("Root")).toEqual([
    ["Strike", "next"],
    ["Frost", "later"],
  ]);
  // The guide's own boons come first, also on the way to a pin.
  expect(steps("Root", [], [{ ...advice.guides[0]!, want: ["Flourish", "Ice"] }]).map(([id]) => id)).toEqual(["Flourish", "Ice"]);
  expect(steps("Pair").map(([id]) => id)).toEqual(["Strike", "Frost"]);
});

test("no best pick on a tie, neither for offers nor for doors", () => {
  const tie = judgeOffer(game, build([]), undefined, offer([{ id: "ZeusAttack" }, { id: "ZeusCast" }]));
  expect(tie.map((v) => v.best)).toEqual([false, false]);
  expect(judgeOffer(game, build([]), undefined, offer([{ id: "ZeusAttack", rarity: "Rare" }, { id: "ZeusCast" }])).map((v) => v.best)).toEqual([false, false]);
  const b = build([], { weapon: "Staff" });
  const doors = judgeDoors(game, b, chooseGoal(game, b), { exits: [exit({ god: "Zeus" }), exit({ id: "2", god: "Poseidon" })] });
  expect(doors.map((d) => [d.text, d.best])).toEqual([
    ["Can offer Zeus Attack", true], // damage first
    ["Toward Storm", false],
  ]);
});

test("doors: every reward of a door is named, and a remark is never about only one of them", () => {
  const verdicts = judgeDoors(game, build([]), undefined, {
    exits: [
      exit({ reward: "MaxHealthDrop", also: [{ reward: "WeaponUpgrade" }] }),
      exit({
        id: "2",
        reward: "WeaponUpgrade",
        also: [
          { reward: "Boon", god: "Zeus" },
          { reward: "NewThing", name: "Shiny" },
        ],
      }),
      exit({ id: "3", reward: "WeaponUpgrade" }),
      exit({ id: "4", kind: "exit" }),
      exit({ id: "5", kind: "miniboss", reward: "MaxHealthDrop" }),
    ],
  });
  expect(verdicts.map((d) => [d.title, d.text])).toEqual([
    ["Max health and Hammer", undefined],
    ["Hammer, Zeus and Shiny", undefined],
    ["Hammer", "Changes your weapon"],
    ["Way on", undefined],
    ["Max health", "Tough fight"],
  ]);
  expect(verdicts[1]!.god).toBe("Zeus");
});

test("many doors: the useful ones first, then other gods, otherwise as they were", () => {
  const b = build(["WaveCast"], { weapon: "Staff" });
  const exits = [
    exit({ id: "gold", reward: "RoomMoneyDrop" }),
    exit({ id: "hidden", hidden: true }),
    exit({ id: "hera", god: "Hera" }),
    exit({ id: "zeus", god: "Zeus" }),
  ];
  const sorted = mostUsefulFirst(judgeDoors(game, b, chooseGoal(game, b), { exits }).map((verdict) => ({ verdict })));
  expect(sorted.map((d) => d.verdict.id)).toEqual(["zeus", "hera", "gold", "hidden"]);
});

test("without hints a door says what is on it and an offer what the game says of it", () => {
  const b = build(["ZeusAttack"], { weapon: "Staff" });
  const goal = chooseGoal(game, b);
  const door = (e: Partial<Exit>): Exit => ({ id: "1", hidden: false, elite: false, also: [], ...e });
  const exits = [door({ god: "Poseidon", reward: "Boon" }), door({ reward: "MaxHealthDrop", kind: "miniboss" }), door({ reward: "ClockworkCountdown2" })];
  expect(judgeDoors(game, b, goal, { exits })[0]).toMatchObject({ best: true, tone: "good" });
  expect(judgeDoors(game, b, goal, { exits }, false).map((d) => [d.title, d.text, d.best])).toEqual([
    ["Poseidon", undefined, false],
    ["Max health", "Tough fight", false],
    ["Clock", "2", false],
  ]);
  const option = (o: Partial<Option>): Option => ({ id: "WaveCast", blocked: false, ...o });
  const says = (kind: string, ...options: Option[]) => judgeOffer(game, b, goal, { open: true, kind, options }, false).map((v) => [v.text, v.best]);
  expect(says("boon", option({}), option({ id: "WaveAttack", replaces: "ZeusAttack" }))).toEqual([
    ["", false],
    ["Replaces Zeus Attack", false],
  ]);
  expect(says("pom", option({ oldLevel: 1, level: 2 }))).toEqual([["Level 1 to 2", false]]);
  expect(says("chaos", option({ curseText: "No gold" }))).toEqual([["First: No gold", false]]);
  const card = option({ curseText: "No gold", blessingText: "+20 max health" });
  expect(judgeOffer(game, b, goal, { open: true, kind: "chaos", options: [card] }, false)[0]!.then).toBe("Then: +20 max health");
});

const rated = (ratings: Advice["ratings"]) => ({ ...game, advice: { ...advice, ratings } });
const best = (g: typeof game, b: Build, options: Partial<Option>[], kind = "boon") =>
  judgeOffer(g, b, chooseGoal(g, b), offer(options, { kind })).map((v) => [v.text, v.tone, v.best]);

test("offer: a strong boon beats a rarer weak one, and a warning is never the pick", () => {
  const g = rated({ ZeusCast: { tier: "A", why: "Strong" }, SunSprint: { tier: "C", why: "Weak" }, WaveAttack: { tier: "D", why: "Bad" } });
  expect(best(g, build([]), [{ id: "SunSprint", rarity: "Epic" }, { id: "ZeusCast" }, { id: "WaveAttack", rarity: "Heroic" }])).toEqual([
    ["Weak", "plain", false],
    ["Strong", "good", true],
    ["Bad", "bad", false],
  ]);
});

test("offer: an Aspect can turn a rating around, and its guide lists what harms it", () => {
  const g = rated({
    Swift: { tier: "B", why: "Faster" },
    Big: { tier: "A", why: "Bigger", aspects: { Odd: "D" } },
    Slow: { tier: "S", why: "Slower but harder" },
  });
  const at = (aspect?: string) => best(g, build([], { weapon: "Staff", aspect }), [{ id: "Swift" }, { id: "Big" }, { id: "Slow" }], "hammer");
  expect(at()).toEqual([
    ["Faster", "good", true],
    ["Bigger", "good", false],
    ["Avoid with this Aspect", "bad", false],
  ]);
  // Another Aspect has no guide here, so only the ratings count.
  expect(at("Odd")).toEqual([
    ["Faster", "plain", false],
    ["Bigger", "bad", false],
    ["Slower but harder", "good", true],
  ]);
});

test("offer: a trade is worth what it adds to the boon given up", () => {
  const g = rated({ ZeusCast: { tier: "A", why: "Strong" }, WaveAttack: { tier: "A", why: "Strong" }, SparkCast: { tier: "B", why: "Fine" } });
  const held = build(["SparkCast"]);
  expect(best(g, held, [{ id: "ZeusCast", replaces: "SparkCast" }, { id: "WaveAttack" }]).map(([, , b]) => b)).toEqual([false, true]);
});

test("offer: chaos says the curse first and picks by the blessing", () => {
  const g = rated({ Might: { tier: "S", why: "More damage" }, Purse: { tier: "D", why: "Some gold" } });
  const verdicts = judgeOffer(
    g,
    build([]),
    undefined,
    offer(
      [
        { id: "Purse", curseName: "Slow" },
        { id: "Might", curseName: "Weak", blessingText: "+35% Attack damage" },
      ],
      { kind: "chaos" },
    ),
  );
  expect(verdicts.map((v) => v.then)).toEqual([undefined, "Then: +35% Attack damage"]);
  expect(verdicts.map((v) => [v.text, v.note, v.best])).toEqual([
    ["First: Slow", "Poor blessing", false],
    ["First: Weak", "Superb blessing", true],
  ]);
});

test("doors: a hammer counts, and a god with a boon of the guide beats one without", () => {
  const b = build(["ZeusAttack", "WaveCast"], { weapon: "Staff", eligible: { Storm: false } });
  const goal = chooseGoal(game, b);
  const says = (...exits: Exit[]) => judgeDoors(game, b, goal, { exits }).map((d) => [d.text, d.best]);
  expect(says(exit({ god: "Hera" }), exit({ id: "2", god: "Apollo" }))).toEqual([
    [undefined, false],
    ["Can unlock Dawn", true],
  ]);
  // Not before the boon that opens it is held.
  const later = { ...game, advice: { ratings: {}, guides: [{ ...advice.guides[0]!, want: ["Tide"], goals: [] }] } };
  const tide = (held: string[]) => judgeDoors(later, build(held, { weapon: "Staff" }), undefined, { exits: [exit({ god: "Poseidon" })] })[0]!.score;
  expect([tide([]), tide(["WaveCast", "WaveAttack"])]).toEqual([0, 60]);
  expect(says(exit({ reward: "WeaponUpgrade" }), exit({ id: "2", god: "Hera" }))[0]).toEqual(["Changes your weapon", true]);
});

test("a run without damage looks for it first: before a hammer at the doors, and among equals on an offer", () => {
  const doors = (held: string[]) =>
    judgeDoors(game, build(held, { weapon: "Staff" }), undefined, { exits: [exit({ reward: "WeaponUpgrade" }), exit({ id: "2", god: "Zeus" })] }).map(
      (d) => d.best,
    );
  expect(doors([])).toEqual([false, true]);
  expect(doors(["WaveAttack"])).toEqual([true, false]);
  const g = rated({ ZeusAttack: { tier: "B", why: "Hits" }, SunSprint: { tier: "B", why: "Runs" } });
  const options = [{ id: "SunSprint" }, { id: "ZeusAttack" }];
  expect(best(g, build([]), options).map(([, , b]) => b)).toEqual([false, true]);
});

test("offer: with one choice blocked the other is no pick", () => {
  const g = rated({ ZeusCast: { tier: "S", why: "Strong" } });
  expect(best(g, build([]), [{ id: "ZeusCast" }, { id: "WaveAttack", blocked: true }]).map(([, , b]) => b)).toEqual([false, false]);
});

test("a weak combo is never steered towards, unless the player pinned it", () => {
  const g = rated({ Storm: { tier: "C", why: "Costs all others" }, SunSprint: { tier: "A", why: "Runs" } });
  const free = build(["ZeusAttack", "WaveCast"]);
  expect(chooseGoal(g, free)?.id).toBe("Dawn");
  expect(best(g, free, [{ id: "Storm" }, { id: "SunSprint" }])[0]).toEqual(["Costs all others", "plain", false]);
  expect(judgeDoors(g, free, undefined, { exits: [exit({ god: "Poseidon" })] })[0]!.text).toBeUndefined();
  const pinned = build(["ZeusAttack", "WaveCast"], { pins: ["Storm"] });
  expect(judgeOffer(g, pinned, chooseGoal(g, pinned), offer([{ id: "Storm" }]))[0]).toMatchObject({ text: "Completes your combo", note: "Costs all others" });
});

test("offer: a trade warns only for a strong combo, and is called weaker when it is", () => {
  const trade = (ratings: Advice["ratings"]) => best(rated(ratings), build(["ZeusCast", "WaveAttack"]), [{ id: "SparkCast", replaces: "ZeusCast" }])[0];
  expect(trade({ Storm: { tier: "A", why: "Good" } })).toEqual(["Avoid: loses Storm", "bad", false]);
  const same = { SparkCast: { tier: "A", why: "Burns" }, Storm: { tier: "C", why: "Little" } } as const;
  expect(trade({ ...same, ZeusCast: { tier: "B", why: "Fine" } })).toEqual(["Burns", "good", false]);
  expect(trade({ ...same, ZeusCast: { tier: "S", why: "Best" } })).toEqual(["Weaker than what it replaces", "bad", false]);
});

test("the first boon of the guide is what a run looks for, also when it is a Cast", () => {
  const cast = { ...game, advice: { ratings: {}, guides: [{ ...advice.guides[0]!, want: ["WaveCast", "ZeusAttack"], goals: [] }] } };
  const doors = (held: string[]) =>
    judgeDoors(cast, build(held, { weapon: "Staff" }), undefined, { exits: [exit({ god: "Poseidon" }), exit({ id: "2", god: "Zeus" })] }).map((d) => d.best);
  expect(doors([])).toEqual([true, false]);
  expect(doors(["SparkCast"])).toEqual([false, true]);
});

test("offer: a line that speaks against the verdict is left out", () => {
  const g = rated({ Swift: { tier: "C", why: "Only for some", aspects: { Plain: "S" } }, Slow: { tier: "D", why: "Too slow" } });
  expect(best(g, build([], { weapon: "Staff", aspect: "Plain" }), [{ id: "Swift" }, { id: "Slow" }], "hammer")).toEqual([
    ["Suits this Aspect", "good", true],
    ["Avoid here: Too slow", "bad", false],
  ]);
});

test("chaos: a harsh curse is never the pick, and its door names the price", () => {
  const g = { ...game, advice: { ratings: { Might: { tier: "S", why: "" }, Purse: { tier: "B", why: "" } }, guides: [], harsh: ["Pain"] } } as typeof game;
  const picks = judgeOffer(
    g,
    build([]),
    undefined,
    offer(
      [
        { id: "Might", curse: "Pain", curseName: "Pain" },
        { id: "Purse", curse: "Slow", curseName: "Slow" },
      ],
      { kind: "chaos" },
    ),
  );
  expect(picks.map((v) => v.best)).toEqual([false, true]);
});

test("pom: what the guide names, and no guess about the rest", () => {
  const pom = (...ids: string[]) =>
    judgeOffer(
      game,
      build(ids, { weapon: "Staff" }),
      undefined,
      offer(
        ids.map((id) => ({ id })),
        { kind: "pom" },
      ),
    ).map((v) => [v.text, v.best]);
  expect(pom("ZeusAttack", "WaveCast")).toEqual([
    ["Suits this Aspect", false],
    ["Gains the most from levels", true],
  ]);
  expect(pom("WaveAttack", "SparkCast")).toEqual([
    ["Stronger Attack", false],
    ["Stronger boon", false],
  ]);
});

test("offer: a boon of the guide still warns when it costs the pin or a strong combo that is ready", () => {
  const held = ["ZeusCast", "WaveAttack"];
  const options = [{ id: "ZeusAttack", replaces: "WaveAttack" }, { id: "SunSprint" }];
  for (const [tier, pins] of [
    ["S", ["Storm"]],
    ["S", []],
    ["C", ["Storm"]],
  ] as const) {
    const g = rated({ Storm: { tier, why: "Strikes" }, ZeusAttack: { tier: "S", why: "Hits" } });
    const b = build(held, { weapon: "Staff", pins: [...pins] });
    expect(judgeOffer(g, b, chooseGoal(g, b), offer(options))[0]).toMatchObject({ text: "Avoid: loses Storm", tone: "bad", best: false });
  }
});

test("what harms the Aspect is not a way to its combo, unless there is no other", () => {
  const without = (...avoid: string[]) => ({ ...game, advice: { ratings: {}, guides: [{ ...advice.guides[0]!, want: ["WaveCast"], avoid }] } });
  const zeus = (g: typeof game) => {
    const b = build(["WaveAttack"], { weapon: "Staff" });
    const goal = chooseGoal(g, b)!;
    return [goal.steps[0]!.id, goal.steps[0]!.instead, judgeDoors(g, b, goal, { exits: [exit({ god: "Zeus" })] })[0]!.text];
  };
  expect(zeus(without("ZeusCast"))).toEqual(["ZeusCast", [], "Can unlock Storm"]); // the Attack is taken
  const b = build(["SunSprint"], { weapon: "Staff", pins: ["Storm"] });
  const goal = chooseGoal(without("ZeusAttack", "WaveCast"), b)!;
  expect(goal.steps.map((s) => [s.id, s.instead])).toEqual([
    ["ZeusCast", []],
    ["WaveAttack", []],
  ]);
});

test("goal: the boon the run is built on comes first, as at the doors", () => {
  const g = { ...game, advice: { ratings: {}, guides: [{ ...advice.guides[0]!, want: ["SunSprint", "ZeusAttack", "WaveCast"] }] } };
  const goal = (held: string[], more: Partial<Run> = {}, by = g) => chooseGoal(by, build(held, { weapon: "Staff", ...more }));
  expect(goal([])).toMatchObject({ id: "Storm", first: "SunSprint" });
  const doors = judgeDoors(g, build([], { weapon: "Staff" }), goal([]), { exits: [exit({ god: "Zeus" }), exit({ id: "2", god: "Apollo" })] });
  expect(doors.map((d) => d.best)).toEqual([false, true]);
  expect(goal(["SunSprint", "WaveCast"])?.first).toBeUndefined();
  // A step to the combo never takes the place of that first boon, and is not called the next one.
  const attack = { ...game, advice: { ratings: {}, guides: [{ ...advice.guides[0]!, want: ["WaveAttack", "ZeusAttack"], goals: ["Dawn2"] }] } };
  const b = new Build(
    {
      ...rules,
      traits: { ...rules.traits, Dawn2: { gods: ["Apollo", "Zeus"], kind: "duo" } },
      req: { Dawn2: { OneFromEachSet: [["ZeusAttack", "ZeusCast"], ["SunSprint"]] } },
    },
    run(["SunSprint"], { weapon: "Staff" }),
  );
  expect(chooseGoal(attack, b)).toMatchObject({ first: "WaveAttack", also: [], steps: [{ id: "ZeusCast", status: "later", instead: [] }, { status: "have" }] });
  expect(goal(["WaveCast"], { pins: ["Storm"] })?.first).toBeUndefined(); // one boon from the pin
  expect(goal([], { gods: ["Zeus", "Poseidon", "Hera", "Hestia"] })?.first).toBeUndefined(); // Apollo cannot come
});

test("goal: what cannot be offered yet is not called good", () => {
  const g = { ...game, advice: { ratings: {}, guides: [{ ...advice.guides[0]!, want: ["ZeusAttack", "Tide", "SunSprint"] }] } };
  expect(chooseGoal(g, build([], { weapon: "Staff" }))!.also).toEqual(["SunSprint"]);
});

test("pom: between two that the guide names there is no pick", () => {
  const g = { ...game, advice: { ratings: {}, guides: [{ ...advice.guides[0]!, poms: ["WaveCast", "ZeusAttack"] }] } };
  const all = judgeOffer(
    g,
    build(["ZeusAttack", "WaveCast"], { weapon: "Staff" }),
    undefined,
    offer([{ id: "WaveCast" }, { id: "ZeusAttack" }], { kind: "pom" }),
  );
  expect(all.map((v) => v.best)).toEqual([false, false]);
});
