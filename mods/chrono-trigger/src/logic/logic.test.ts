import { expect, test } from "vitest";
import type { Tables, Tech } from "../art/tables.ts";
import { CLOSING, NEXT, OPEN_WORLD } from "../data/story.ts";
import { atPlace, closing, flag, here, heroNames, leftBehind, next, opened, places, sideStories } from "./places.ts";
import { nextTech, secret, together } from "./techs.ts";
import { AFTER_BATTLE_MS, firstView, nextView, type View, type ViewEvent } from "./view.ts";

/** Flags with these chests open and these bits set. */
function flags(chests: number[], bits: [number, number][] = []) {
  const f = new Uint8Array(511);
  for (const n of chests) f[n >> 3]! |= 1 << (n & 7);
  for (const [at, b] of bits) f[at - 1]! |= b;
  return Buffer.from(f).toString("hex");
}
const rooms = [
  { name: "Cave", bank: 41, chests: [0, 1] },
  { name: "Cave", bank: 41, chests: [9] },
  { name: "Cave", bank: 42, chests: [20] },
  { bank: 255, chests: [30] },
  { name: "Tyranno Lair", bank: 39, chests: [40, 41] },
  { name: "Inn", bank: 42, chests: [] },
];
const tables: Tables = { monsters: [], charms: new Map(), techs: [], rooms };

test("flags are counted from 1, chests from 0", () => {
  const f = flags([0, 9], [[511, 0x80]]);
  expect([opened(f, 0), opened(f, 1), opened(f, 9), flag(f, [511, 0x80]), flag(f, [1, 2])]).toEqual([true, false, true, true, false]);
});
test("a place is all rooms of one name in one era", () => {
  expect(here(tables, 0, flags([0]))).toEqual({ name: "Cave", era: "600", inRoom: 1, inPlace: 2, chests: 3 });
  expect(here(tables, 3, flags([]))).toMatchObject({ inRoom: 1, inPlace: 1 });
  expect(here(tables, 99, flags([]))).toBeUndefined();
});
test("before a new game has a place, none is named", () => {
  expect([atPlace(undefined), atPlace(0), atPlace(2)]).toEqual([undefined, undefined, 2]);
});
test("left behind: begun, not finished, not here, and still there", () => {
  const all = places(tables, flags([0, 40]));
  expect(all).toHaveLength(3);
  expect(leftBehind(all, 0x90).map((p) => [p.name, p.left])).toEqual([["Cave", 2], ["Tyranno Lair", 1]]); // prettier-ignore
  expect(leftBehind(all, 0x90, { name: "Cave", era: "600" }).map((p) => p.name)).toEqual(["Tyranno Lair"]);
  expect(leftBehind(all, 0x9f).map((p) => p.name)).toEqual(["Cave"]);
});
test("a place closes soon only while the story is there and something is left", () => {
  expect(closing(places(tables, flags([40])), 0x98)).toEqual({ name: "Tyranno Lair", left: 1 });
  expect(closing(places(tables, flags([40, 41])), 0x98)).toBeUndefined();
  expect(closing(undefined, 0x98)).toEqual({}); // without the tables nobody knows whether you have been there
  expect(closing(undefined, 0x9f)).toBeUndefined();
  for (const c of CLOSING) expect(c.from).toBeLessThanOrEqual(c.last);
});
test("a place that closes is not named before you have been there", () => {
  const all = places(tables, flags([]));
  expect(closing(all, 0x98)).toEqual({});
  expect(closing(all, 0x98, here(tables, 4, flags([])))).toEqual({ name: "Tyranno Lair", left: 2 });
});
test("the story goes on in order and always has a next step", () => {
  expect(NEXT.map((n) => n.from)).toEqual([...NEXT.map((n) => n.from)].sort((a, b) => a - b));
  for (let story = 0; story < 256; story++) expect(next(story).text).toBeTruthy();
  expect(next(0x5e)).toEqual({ from: 0x5d, era: "600 A.D.", text: "Climb the Denadoro Mountains." });
  // asking for one step is not asking for the one after it, while the counter may move within a step
  expect([next(0x5d).from === next(0x62).from, next(0x62).from === next(0x63).from]).toEqual([true, false]);
});
test("nothing of the side stories is told before every era is open", () => {
  expect(sideStories(OPEN_WORLD - 1, flags([]))).toEqual([]);
  const open = sideStories(OPEN_WORLD, flags([], [[0x057, 0x40], [0x050, 0x40]])); // prettier-ignore
  expect(open.filter((s) => s.done).map((s) => s.where)).toEqual(["Death Peak", "Giant’s Claw"]);
});
test("names the player gave, in the names of places", () => {
  expect(heroNames("<NAME_LUC>'s House", new Map([[2, "Lulu"]]))).toBe("Lulu's House");
  expect(heroNames("<NAME_CRO>'s <NAME_XYZ>", new Map())).toBe("Crono's <NAME_XYZ>");
});

test("the next tech and its price; the third of four heroes is taught", () => {
  expect(nextTech(0, 6)).toEqual({ nth: 7, points: 800, taught: false });
  expect(nextTech(0, 2)).toEqual({ nth: 3, points: 0, taught: true });
  expect(nextTech(3, 2)).toEqual({ nth: 3, points: 5, taught: false });
  expect(nextTech(6, 8)).toBeUndefined();
});
test("Spekkio and his magic are not told before the End of Time", () => {
  const [crono, robo] = [0, 3];
  expect([secret(crono, 3, 2, 71), secret(crono, 3, 2, 72), secret(crono, 2, 1, 71), secret(robo, 3, 2, 71)]).toEqual([true, false, false, false]);
  expect(secret(crono, 5, 1, 71)).toBe(true); // a tech together that needs one after the lesson
  expect(secret(crono, 5, 4, 0)).toBe(false); // New Game +: he has had it
});
test("techs together: known, and the one that is nearest", () => {
  const t = (id: number, ...by: [number, number][]): Tech => ({
    id,
    magic: false,
    by: by.map(([hero, needs]) => ({ hero, needs, mp: 1 })),
    elements: 0,
    power: 1,
    reach: "one",
  });
  const techs = [t(1, [0, 1]), t(57, [0, 1], [1, 3]), t(58, [0, 5], [1, 5]), t(59, [0, 4], [1, 3]), t(60, [0, 1], [2, 1]), t(102, [0, 1], [1, 1], [2, 1])];
  const known = new Map([[0, 3], [1, 3], [2, 8]]); // prettier-ignore
  const two = together(techs, [0, 1], known);
  expect([two.ready.map((x) => x.id), two.next?.tech.id, two.next?.lacks, two.total]).toEqual([[57], 59, [{ hero: 0, needs: 4, more: 1 }], 3]);
  expect(together(techs, [0, 1, 2], known).ready.map((x) => x.id)).toEqual([57, 60, 102]);
});

const go = (...events: ViewEvent[]) => events.reduce<View>(nextView, firstView);
const [on, off, after] = [{ type: "fight", on: true }, { type: "fight", on: false }, { type: "after" }] as const;
const tap = (tab: View["tab"]) => ({ type: "tap", tab }) as const;
test("a fight opens Battle, and the tab from before comes back after it", () => {
  expect(go(tap("party"), on).tab).toBe("battle");
  expect(go(tap("party"), on, off).tab).toBe("battle");
  expect(go(tap("party"), on, off, after).tab).toBe("party");
  expect(go(tap("party"), on, off, on, after).tab).toBe("battle");
  expect(go(tap("party"), on, off, on, off, after).tab).toBe("party");
  expect(AFTER_BATTLE_MS).toBe(4000);
});
test("a tapped tab stays, in the fight and after it", () => {
  expect(go(on, tap("journey"), off, after).tab).toBe("journey");
  expect(go(on, off, tap("battle"), after).tab).toBe("battle");
});
