import { expect, test } from "vitest";
import { blocks, done, found, title } from "./mission.ts";

const task = (text: string, state: "active" | "done" | "failed", optional = false) => ({ text, state, optional });
const goal = (text: string, state: "active" | "done" | "failed", optional = false, tasks: ReturnType<typeof task>[] = []) => ({ text, state, optional, tasks });

test("what must be done comes first, what is over last", () => {
  const list = blocks([goal("over", "done"), goal("may", "active", true), goal("lost", "failed", true), goal("must", "active"), goal("must too", "active")]);
  expect(list.map((b) => b.title)).toEqual(["must", "must too", "may", "over", "lost"]);
});

test("open tasks first, optional ones after the others, and the latest finished one on top", () => {
  const [b] = blocks([goal("g", "active", false, [task("one", "done"), task("maybe", "active", true), task("two", "done"), task("now", "active")])]);
  expect(b!.open.map((t) => t.text)).toEqual(["now", "maybe"]);
  expect(b!.over.map((t) => t.text)).toEqual(["two", "one"]);
});

test("nothing is called optional twice", () => {
  const [b, c] = blocks([goal("(Optional) g", "active", true, [task("(Optional) a", "active", true), task("b", "active", true)]), goal("h", "active", true)]);
  expect([b!.optional, c!.optional]).toEqual([false, true]);
  expect(b!.open.map((t) => t.optional)).toEqual([false, true]);
});

test("a goal that is over has nothing open", () => {
  expect(blocks([goal("g", "done", false, [task("left open", "active")])])[0]!.open).toEqual([]);
});

test("what has no name of its own is called after its map, or else its chapter", () => {
  const words = new Map([["MapNames.L_Mill_P", "The Mill"]]);
  expect(title({ name: "Grain", map: "L_Mill_P", chapter: "One" }, words)).toBe("Grain");
  expect(title({ map: "L_Mill_P", chapter: "One" }, words)).toBe("The Mill");
  expect(title({ map: "L_Mill_P", chapter: "One" }, undefined)).toBe("One");
  expect(title({}, words)).toBeUndefined();
});

const COUNTS = { hostiles: { n: 2 }, alarms: { n: 0 }, runes: { n: 1, of: 5 }, shrines: { n: 0, of: 2 }, coins: { n: 212, of: 1480 }, paintings: { n: 0 } };

test("without hints nothing says how much there is, not even that there is a shrine", () => {
  expect(found(COUNTS, false)).toEqual([
    { name: "Runes", value: "1" },
    { name: "Coins", value: "212" },
  ]);
  expect(done(COUNTS, false)).toEqual([]);
  expect(found({ shrines: { n: 1, of: 2 } }, false)).toEqual([{ name: "Shrines", value: "1" }]);
});

test("with hints everything the game counts", () => {
  expect(found(COUNTS, true).map((t) => t.value)).toEqual(["1 of 5", "0 of 2", "212 of 1480"]);
  expect(done(COUNTS, true)).toEqual([
    { name: "Hostiles killed", value: "2" },
    { name: "Alarms rung", value: "0" },
  ]);
  expect(found(undefined, true)).toEqual([]);
});
