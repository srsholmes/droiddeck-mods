import { expect, test } from "vitest";
import { AIR, pieces, trail, TRAIL_MOST, type Way } from "./way.ts";

type P = Way["points"][number];
const way = (n: number, points: P[], more: Partial<Way> = {}): Way => ({ run: "a", level: "L", n, at: [0, 0, 0], points, ...more });
/** Y goes to the right: metres. */
const p = (right: number, how: 0 | 1 | 2 | 3 = 0, cut = false): P => (cut ? [0, right * 10, 0, how, 1] : [0, right * 10, 0, how]);

test("the way goes on over messages that overlap, and starts anew in another level or another start of the game", () => {
  const one = trail(undefined, way(3, [p(0, 0, true), p(1), p(2)]));
  expect(trail(one, way(3, [p(0, 0, true), p(1), p(2)]))).toBe(one);
  const two = trail(one, way(4, [p(1), p(2), p(3)]));
  expect(two.points.map((x) => x[1])).toEqual([0, 10, 20, 30]);
  expect(trail(two, way(5, [p(9, 0, true)], { level: "M" })).points).toHaveLength(1);
  expect(trail(two, way(1, [p(9, 0, true)], { run: "b" })).points).toHaveLength(1);
});

test("after points that never came nothing is joined, and the way has an end", () => {
  const one = trail(undefined, way(1, [p(0, 0, true)]));
  expect(trail(one, way(9, [p(50), p(51)])).points.map((x) => x[4])).toEqual([1, 1, undefined]);
  let t = one;
  for (let n = 2; n < TRAIL_MOST + 50; n++) t = trail(t, way(n, [p(n - 1), p(n)]));
  expect(t.points).toHaveLength(TRAIL_MOST);
});

test("the way is drawn in pieces of one kind that touch, older ones first", () => {
  const all = pieces([p(0, 0, true), p(1), p(2, AIR), p(3, AIR), p(4), p(90, 0, true), p(91)]);
  expect(all.map((x) => [x.how, ...x.at.map(([r]) => r)])).toEqual([[0, 0, 1], [1, 1, 2, 3], [0, 3, 4], [0, 90, 91]]); // prettier-ignore
  expect(all.at(-1)!.age).toBe(1);
  expect(pieces([p(0, 0, true)])).toEqual([]);
});
