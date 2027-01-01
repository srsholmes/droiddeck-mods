import { expect, test } from "vitest";
import type { Layout, Mark, RegionFile } from "../art/region.ts";
import { frame, inked, standing, view, type Seen, type View } from "./map.ts";

/** Two areas of 8 by 2 tiles side by side; 40 has ink in its first tile only. */
const sheet = (map: number, width = 512) => ({
  map,
  width,
  height: 128,
  ink: new Uint8Array(width * 128),
  x0: -10,
  z0: 20,
});
const mark = (more: Partial<Mark>): Mark => ({
  map: 40,
  group: 1,
  index: 0,
  type: 3,
  sx: 24,
  sy: 8,
  dx: 25,
  dy: 9,
  gate: 0,
  ...more,
});
const file = (marks: Mark[] = [], sheets = [sheet(40), sheet(41)]): RegionFile => ({ sheets, marks });
const layout: Layout = {
  places: [{ map: 41, x: 200, y: 0 }, { map: 40, x: 20, y: 0 }], // prettier-ignore
  exits: [{ x: 20, y: 10, lx: 20, ly: 0, text: 1, gate: 90 }, { x: 330, y: 10, lx: 330, ly: 0, text: 2, gate: 0xffff }], // prettier-ignore
  links: [{ a: 40, b: 41, ax: 1, ay: 2, bx: 3, by: 4 }],
};
const exitNames = new Map([[1, "West"], [2, "East"]]); // prettier-ignore
const slots: (number | undefined)[] = [];
[slots[40], slots[41]] = [7, 8];
const hex = (...on: number[]) => {
  const b = Buffer.alloc(32);
  for (const n of on) b[n >> 3]! |= 1 << (n & 7);
  return b.toString("hex");
};
const story = { flags: new Uint8Array(64), scenario: 1, exit: 0 };
const now = (areas: Seen["areas"], more = {}) => ({
  map: 40,
  slot: 7 as number | undefined,
  seen: { areas },
  fresh: undefined,
  story,
  ...more,
});
const look = (f: RegionFile, n: ReturnType<typeof now>, l: Layout | undefined = layout) => view({ file: f, layout: l, slots, exitNames, gates: [] }, n) as View;
const tiles = (v: View, i = 0) => v.parts[i]!.explored.flatMap((r, y) => r.flatMap((on, x) => (on ? [[x, y]] : [])));

test("explored tiles of the area and of its neighbours, at their places", () => {
  const v = look(file(), now([[7, hex(0, 9)], [8, hex(3)]])); // prettier-ignore
  expect(v.parts.map((p) => [p.map, p.x, p.here])).toEqual([[40, 20, true], [41, 200, false]]); // prettier-ignore
  expect([tiles(v), tiles(v, 1)]).toEqual([[[0, 0], [1, 1]], [[3, 0]]]); // prettier-ignore
  expect(v.ways).toHaveLength(1);
});
test("a neighbour never seen is not there, nor the way to it, nor its exits", () => {
  const v = look(file(), now([[7, hex(0)], [8, hex()]])); // prettier-ignore
  expect([v.parts.length, v.ways.length]).toEqual([1, 0]);
  expect(v.exits.map((e) => [e.name, e.shut, e.reached])).toEqual([["West", true, true]]);
});
test("the way to an exit counts for whether it is reached; it is no way between areas", () => {
  const far: Layout = {
    ...layout,
    exits: [{ x: 90, y: 90, lx: 90, ly: 95, text: 1, gate: 0xffff }],
    links: [{ a: 40, b: 40, ax: 90, ay: 88, bx: 60, by: 20 }],
  };
  const [near, not] = [hex(2), hex(7)].map((h) => look(file(), now([[7, h]]), far));
  expect(near!.exits).toMatchObject([{ reached: true, way: { ax: 60, ay: 20, bx: 90, by: 88 } }]);
  expect([near!.ways, not!.exits[0]!.reached]).toEqual([[], false]);
});
test("an exit belongs to the area whose way out ends there, though another is nearer", () => {
  const l: Layout = { ...layout, exits: [{ x: 205, y: 40, lx: 0, ly: 0, text: 1, gate: 0xffff }], links: [{ a: 40, b: 40, ax: 140, ay: 20, bx: 205, by: 40 }] };
  expect(look(file(), now([[7, hex(7)]]), l).exits.map((e) => e.reached)).toEqual([true]);
});
test("a neighbour whose explored tiles are bare paper is not shown", () => {
  const f = { ...file(), inked: [[[]], [[true, false, false, false], []]] };
  const at = (n: number) => look(f, now([[7, hex(0)], [8, hex(n)]])).parts.length; // prettier-ignore
  expect([at(0), at(3)]).toEqual([2, 1]);
});
test("an exit's name waits until the ground before it is explored", () => {
  expect(look(file(), now([[7, hex(5)]])).exits.map((e) => e.reached)).toEqual([false]);
});
test("what was explored since entering is added, but only for this very area", () => {
  const fresh = { map: 40, width: 512, height: 128, tiles: hex(2) };
  expect(tiles(look(file(), now([[7, hex(0)]], { fresh })))).toEqual([[0, 0], [2, 0]]); // prettier-ignore
  expect(tiles(look(file(), now([], { fresh: { ...fresh, map: 41 } })))).toEqual([]);
  expect(tiles(look(file(), now([], { fresh: { ...fresh, width: 1024 } })))).toEqual([]);
});
test("game and files disagree about the area's record: nothing of the save is shown", () => {
  const v = look(file(), now([[7, hex(0)], [8, hex(3)]], { slot: 9 })); // prettier-ignore
  expect([v.parts.length, tiles(v)]).toEqual([1, []]);
});
test("why there is no map", () => {
  expect(look(file(), now([], { map: 5 }))).toBe("none");
  expect(look(file([], [sheet(40), sheet(40)]), now([]))).toBe("floors");
  expect(look(file([], [sheet(40, 2048)]), now([]))).toBe("size");
});
test("a layout for other areas is not used", () => {
  const v = look(file(), now([[7, hex(0)], [8, hex(3)]]), { ...layout, places: [{ map: 9, x: 5, y: 5 }] }); // prettier-ignore
  expect([v.parts.length, v.parts[0]!.x, v.exits.length]).toEqual([1, 0, 0]);
});
test("a symbol needs its gate and explored ground; the story's exit has to be the one", () => {
  const types = (marks: Mark[], ...on: number[]) => look(file(marks), now([[7, hex(...on)]])).symbols.map((s) => s.type);
  expect(look(file([mark({})]), now([[7, hex(1)]])).symbols).toEqual([{ type: 3, x: 45, y: 9, way: undefined }]);
  expect(types([mark({})], 0)).toEqual([]);
  expect(types([mark({ gate: 90 }), mark({ gate: 1 }), mark({ gate: 0xffff })], 1)).toEqual([]);
  expect(types([mark({ type: 20 })], 0)).toEqual([20]);
  expect(types([mark({ type: 14, group: 6 }), mark({ type: 14, group: 6, index: 1 })], 0)).toEqual([14]);
  expect(types([mark({ type: 17, group: 9 })], 1)).toEqual([]);
});
test("a symbol beside its spot has a line to it", () => {
  const [far, on] = look(file([mark({ dx: 60, dy: 30 }), mark({})]), now([[7, hex(1)]])).symbols;
  expect(far!.way).toEqual({ ax: 80, ay: 30, bx: 20 + mark({}).sx, by: mark({}).sy });
  expect(on!.way).toBeUndefined();
  expect(look(file([mark({ type: 20, dx: 60, dy: 30 })]), now([[7, hex(0)]])).symbols).toEqual([{ type: 20, x: 80, y: 30, way: undefined }]);
});
test("your place counts only on the sheet the game means", () => {
  const here = { x: 0, z: 25, ox: -10, oz: 20 };
  expect(standing(here, sheet(40))).toEqual({ x: 10, y: 5 });
  expect(standing({ ...here, ox: -4 }, sheet(40))).toBeUndefined();
  expect(standing({ ...here, x: 900 }, sheet(40))).toBeUndefined();
  expect(standing({}, sheet(40))).toBeUndefined();
});
test("where the file's corner is a little off, the game's counts", () => {
  expect(standing({ x: 230.1, z: 23.7, ox: -10, oz: 22 }, sheet(40))).toBeUndefined();
  const at = standing({ x: 0, z: 25, ox: -10, oz: 22 }, sheet(40));
  expect(at).toEqual({ x: 10, y: 3 });
});
test("the picture holds the explored ground that has ink, and the names of exits; or the whole sheet", () => {
  const s = sheet(40);
  s.ink[0] = 9;
  const part = look(file([], [s, sheet(41)]), now([[7, hex(0, 7)]])).parts[0]!;
  expect(frame(part, s, inked(s))).toEqual({
    x: 20,
    y: 0,
    width: 16,
    height: 16,
  });
  expect(frame(part, s, inked(s), [{ lx: 64, ly: 8 }])).toEqual({
    x: 20,
    y: 0,
    width: 48,
    height: 16,
  });
  expect(frame({ ...part, explored: [] }, s, inked(s))).toEqual({
    x: 20,
    y: 0,
    width: 128,
    height: 32,
  });
});
