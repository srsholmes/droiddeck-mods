import { expect, test } from "vitest";
import { boardCorner, buyable, kindOf, listed, rules, type Build, type Square } from "./licences.ts";

const hex = (bytes: number, ...on: number[]) => {
  const b = Buffer.alloc(bytes);
  for (const n of on) b[n >> 3]! |= 1 << (n & 7);
  return b.toString("hex");
};
const member = (id: number, lp: number, owned: number[], jobs = [0], joined = true) => ({ id, joined, jobs, lp, licences: hex(47, ...owned) });
const build = (keys: number[], ...members: Build["members"][number][]): Build => ({ members, keys: hex(8, ...keys) });
/** Licences: 0 to 17 quickenings, 18 to 30 espers, 31 on the ordinary ones, 40 the second board. */
const nodes = Array.from({ length: 50 }, (_, i) => (i < 18 ? [30, 19, 2] : i < 31 ? [50, 20, 3] : i === 40 ? [1, 0x1e, 0] : [i, 1, 0]));
const row = (...squares: (number | undefined)[]) => ({
  width: squares.length,
  height: 1,
  squares,
});
const states = (b: Build, ...squares: (number | undefined)[]) => rules(b, nodes, 0).squares(row(...squares)).map((s) => s.bar ?? s.state); // prettier-ignore

test("beside an owned square: bought with enough LP, else dear; the rest is closed", () => {
  expect(states(build([], member(0, 35, [32])), 36, 32, 35, 33)).toEqual(["dear", "owned", "buy", "closed"]);
  expect(states(build([], member(0, 35, [32])), 32, undefined, 33)).toEqual(["owned", "closed"]);
});
test("squares above and below count, those at the end of the row before don't", () => {
  const board = { width: 2, height: 2, squares: [33, 32, 34, 35] };
  expect(rules(build([], member(0, 99, [32])), nodes, 0).squares(board).map((s) => s.state)).toEqual(["buy", "owned", "closed", "buy"]); // prettier-ignore
});
test("three quickenings at most", () => {
  expect(states(build([], member(0, 99, [32, 1, 2])), 32, 3)).toEqual(["owned", "buy"]);
  expect(states(build([], member(0, 99, [32, 1, 2, 4])), 32, 3)).toEqual(["owned", "three"]);
});
test("an esper has to be won, and goes to one who is in the party", () => {
  expect(states(build([], member(0, 99, [32])), 32, 20)).toEqual(["owned", "esper"]);
  expect(states(build([20], member(0, 99, [32])), 32, 20)).toEqual(["owned", "buy"]);
  expect(states(build([20], member(0, 99, [32]), member(1, 0, [20])), 32, 20)).toEqual(["owned", "taken"]);
  expect(states(build([20], member(0, 99, [32]), member(1, 0, [20], [0], false)), 32, 20)).toEqual(["owned", "buy"]);
});
test("the second board opens with its key item", () => {
  expect(states(build([], member(0, 99, [32])), 32, 40)).toEqual(["owned", "second"]);
  expect(states(build([31], member(0, 99, [32])), 32, 40)).toEqual(["owned", "buy"]);
});
test("a gambit slot may still be shut by the story, until somebody owns one", () => {
  const more = Array.from({ length: 280 }, () => [10, 1, 0]);
  const slots = (b: Build) => rules(b, more, 0).squares(row(100, 266)).map((s) => [s.state, s.later]); // prettier-ignore
  const me = member(0, 99, [100]);
  expect(slots(build([], me))[1]).toEqual(["buy", true]);
  expect(slots(build([], me, member(1, 0, [275])))[1]).toEqual(["buy", false]);
  expect(buyable(build([], me), more, [row(100, 266, 101)], 0)).toBe(0);
});
test("a rule nobody knows forbids", () => {
  expect(rules(build([], member(0, 99, [1])), [[1, 1, 0], [1, 1, 0], [1, 1, 7]], 0).squares(row(1, 2))[1]!.bar).toBe("unknown"); // prettier-ignore
});
test("a licence on both boards is counted once", () => {
  const boards = [row(32, 33), row(32, 33, 34), undefined];
  expect(buyable(build([], member(0, 99, [32], [0, 1])), nodes, boards, 0)).toBe(1);
  expect(buyable(build([], member(0, 99, [32], [2])), nodes, boards, 0)).toBe(0);
  expect(buyable(build([], member(0, 99, [32])), nodes, boards, 5)).toBe(0);
});
const square = (x: number, y: number, state: Square["state"], cost = 1, node = 100 * y + x): Square => ({
  x,
  y,
  state,
  cost,
  node,
  bar: undefined,
  later: false,
});
test("the list: what the LP buys first, cheap before dear, each once", () => {
  const all = [
    square(0, 0, "dear", 5),
    square(1, 0, "buy", 9),
    square(2, 0, "buy", 3),
    square(3, 0, "buy", 3, 2),
    square(4, 0, "closed"),
    square(5, 0, "owned"),
  ];
  expect(listed(all).map((s) => s.x)).toEqual([2, 1, 0]);
});
test("a board opens around what is owned and never shows past its edge", () => {
  const all = Array.from({ length: 400 }, (_, i) => square(i % 20, Math.floor(i / 20), i === 210 ? "owned" : "closed"));
  const window = { width: 300, height: 200 };
  expect(boardCorner(all, window, 50, undefined)).toEqual({
    scale: 50,
    x: 150 - 10.5 * 50,
    y: 100 - 10.5 * 50,
  });
  expect(boardCorner(all, window, 50, { x: -9, y: 99 })).toEqual({
    scale: 50,
    x: -0,
    y: 200 - 1000,
  });
  expect(boardCorner(all, window, undefined, { x: 3, y: 3 })).toEqual({
    scale: 10,
    x: 50,
    y: 0,
  });
  expect(boardCorner([], window, 50, undefined)).toEqual({
    scale: 50,
    x: 0,
    y: 0,
  });
});
test("what a licence is about", () => {
  expect([1, 5, 8, 11, 14, 17, 19, 20, 30, undefined].map(kindOf)).toEqual([
    "weapon",
    "armor",
    "accessory",
    "magick",
    "technick",
    "boost",
    "quickening",
    "esper",
    "other",
    "other",
  ]);
});
