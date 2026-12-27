import { expect, test } from "vitest";
import { fightView, nextBoss } from "./bosses.ts";
import { buildList, chooseGoal } from "./combos.ts";
import { judgeDoors } from "./doors.ts";
import { judgeOffer } from "./offer.ts";
import { progress, reachable } from "./rules.ts";
import { build, game, run } from "./sample.ts";
import type { BossState, Exit, Offer, Option } from "../protocol.ts";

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

test("the choice stays put while two goals are equally near", () => {
  const b = build(["ZeusAttack"]);
  expect(chooseGoal(game, b)?.id).toBe("Dawn");
  expect(chooseGoal(game, b, "Storm")?.id).toBe("Storm");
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
  expect(cast).toMatchObject({ text: "Avoid: replaces Wave Cast", tone: "bad", best: false });
  expect(sprint).toMatchObject({ text: "Goes well with Storm", best: false });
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
    text: "Part of Storm",
    note: "Level 1 to 2",
    best: true,
  });
  expect(judgeOffer(game, b, undefined, offer([{ id: "x", curseName: "Slow" }], { kind: "chaos" }))[0]!.text).toBe("First: Slow");
});

const exit = (e: Partial<Exit>): Exit => ({ id: "1", hidden: false, elite: false, also: [], ...e });

test("doors: marks the god that can finish the combo, and keeps hidden doors hidden", () => {
  const b = build(["WaveCast"], { weapon: "Staff" });
  const doors = judgeDoors(b, chooseGoal(game, b), {
    exits: [exit({ god: "Apollo" }), exit({ id: "2", god: "Zeus" }), exit({ id: "3", hidden: true, god: "Zeus" })],
  });
  expect(doors.map((d) => [d.title, d.text, d.best])).toEqual([
    ["Apollo", undefined, false],
    ["Zeus", "Can finish Storm", true],
    ["Unknown", undefined, false],
  ]);
});

test("doors: one door is no choice, and a reward we do not know keeps the game's name", () => {
  const b = build(["WaveCast"], { weapon: "Staff" });
  expect(judgeDoors(b, chooseGoal(game, b), { exits: [exit({ god: "Zeus" })] })[0]!.best).toBe(false);
  expect(judgeDoors(b, undefined, { exits: [exit({ reward: "NewThing", name: "Shiny" }), exit({ reward: "Other" })] }).map((d) => d.title)).toEqual([
    "Shiny",
    "Reward",
  ]);
});

test("next boss: only when there is no doubt", () => {
  expect(nextBoss(game, run([], { biome: "F" }))?.id).toBe("Witch");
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
