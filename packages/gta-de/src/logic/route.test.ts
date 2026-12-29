import { expect, test } from "vitest";
import type { Roads } from "../files.ts";
import type { Spot } from "./geo.ts";
import { drawn, findRoute, follow, network } from "./route.ts";

/**
 *   0 --- 1 --- 2        y 100     3: a one-way street from 4 to 1
 *   |     ^     |
 *   3 --- 4 --- 5        y 0       6-7 an island, 8-9 a way for boats, 10-11 a bridge over 3-4
 */
const place = (x: number, y: number, z = 0, more = {}) => ({ x, y, z, water: false, off: false, ...more });
const way = (from: number, to: number, there = 1, back = 1) => ({ from, to, there, back });
const roads: Roads = {
  places: [
    ...[place(0, 100), place(100, 100), place(200, 100), place(0, 0), place(100, 0), place(200, 0)],
    ...[place(1000, 0), place(1000, 200), place(0, -50, 0, { water: true }), place(200, -50, 0, { water: true })],
    ...[place(50, -300, 12), place(50, 300, 12)],
  ],
  ways: [way(0, 1), way(1, 2), way(0, 3), way(3, 4), way(4, 5), way(5, 2), way(1, 4, 0, 1), way(6, 7), way(8, 9), way(10, 11)],
};
const net = network(roads);
const spots = (r: ReturnType<typeof findRoute>) => r?.points.map((p) => [Math.round(p.x), Math.round(p.y)]);

test("follows the roads, and counts the bits beside them", () => {
  const r = findRoute(net, { x: 90, y: -5 }, { x: 110, y: 108 });
  expect(spots(r)).toEqual([
    [90, 0],
    [100, 0],
    [100, 100],
    [110, 100],
  ]);
  expect(r!.metres).toBeCloseTo(5 + 10 + 100 + 10 + 8);
});
test("goes round a one-way street, unless the way round is far longer", () => {
  const down = findRoute(net, { x: 98, y: 100 }, { x: 98, y: 0 })!;
  expect(down.metres).toBeCloseTo(98 + 100 + 98);
  const only = network({ places: roads.places, ways: [way(1, 4, 0, 1)] });
  expect(spots(findRoute(only, { x: 100, y: 100 }, { x: 100, y: 0 }))).toEqual([
    [100, 100],
    [100, 0],
  ]);
});
test("starts the way you face when both ways are about as long", () => {
  const from = (heading: number) => spots(findRoute(net, { x: 0, y: 52, heading }, { x: 200, y: 50 }))![1];
  expect(from(0)).toEqual([0, 100]);
  expect(from(180)).toEqual([0, 0]);
});
test("stays on the bridge or under it", () => {
  const start = (z: number, goal: Spot) => spots(findRoute(net, { x: 51, y: 3, z }, goal))?.[0];
  expect(start(12, { x: 50, y: 290 })).toEqual([50, 3]);
  expect(start(0, { x: 200, y: 50 })).toEqual([51, 0]);
});
test("a goal across the street is not a way round the block", () => {
  const twoSides = network({ places: [place(0, 0), place(200, 0), place(200, 20), place(0, 20)], ways: [way(0, 1, 1, 0), way(1, 2), way(2, 3, 1, 0)] });
  expect(findRoute(twoSides, { x: 50, y: 0 }, { x: 50, y: 20 })).toBeUndefined();
  expect(findRoute(twoSides, { x: 50, y: 0 }, { x: 120, y: 20 })!.metres).toBeCloseTo(150 + 20 + 80);
});
test("both on one street", () => {
  expect(spots(findRoute(net, { x: 20, y: 0 }, { x: 80, y: 0 }))).toEqual([
    [20, 0],
    [80, 0],
  ]);
});
test("to an island it leads to neither end that can't be reached", () => {
  const r = findRoute(net, { x: 0, y: 0 }, { x: 990, y: 100 })!;
  expect(r.points.at(-1)).toMatchObject({ x: 200 });
  expect(r.beyond).toBeGreaterThan(700);
});
test("no way by road in the air, at sea, or when the goal is nearer than the road", () => {
  const goal = { x: 200, y: 100 };
  expect(findRoute(net, { x: 0, y: 0, z: 60 }, goal)).toBeUndefined();
  expect(findRoute(net, { x: -400, y: 0, z: 0 }, goal)).toBeUndefined();
  expect(findRoute(net, { x: 60, y: 48 }, { x: 60, y: 60 })).toBeUndefined();
  expect(findRoute(network({ places: [], ways: [] }), { x: 0, y: 0 }, goal)).toBeUndefined();
});
test("what is left gets shorter, and is given up when you leave it", () => {
  const r = findRoute(net, { x: 0, y: 0 }, { x: 200, y: 95 })!;
  const goal = { x: 200, y: 95 };
  const later = follow(r, { x: 120, y: 4 }, goal)!;
  expect(later.points[0]).toEqual({ x: 120, y: 0, z: 0 });
  expect(later.metres).toBeCloseTo(4 + 80 + 95);
  expect(follow(later, { x: 200, y: 50 }, goal)!.metres).toBeCloseTo(45);
  expect(follow(r, { x: 100, y: 60 }, goal)).toBeUndefined();
});
test("a way that comes back past you doesn't lose the loop in between", () => {
  const loop = [
    [0, 0],
    [100, 0],
    [100, 40],
    [0, 40],
    [0, 4],
    [50, 4],
    [900, 4],
  ].map(([x, y]) => ({ x: x!, y: y!, z: 0 }));
  const goal = { x: 900, y: 4 };
  const left = follow({ points: loop, metres: 0, beyond: 0 }, { x: 20, y: 3 }, goal)!;
  expect(left.points[0]).toEqual({ x: 20, y: 0, z: 0 });
  expect(left.points).toHaveLength(7);
  // nor on the pavement, where the way back is nearer
  expect(follow({ points: loop, metres: 0, beyond: 0 }, { x: 20, y: 14 }, goal)!.points).toHaveLength(7);
});
test("a known way ends where a new one would: at a goal beside the road, or across the street", () => {
  const door = { x: 100, y: 20 };
  const toDoor = findRoute(net, { x: 0, y: 0 }, door)!;
  expect(follow(toDoor, { x: 90, y: 0 }, door)!.metres).toBeCloseTo(10 + 20);
  expect(follow(toDoor, door, door)).toBeUndefined();
  const block = network({ places: [place(0, 0), place(500, 0), place(500, 30), place(0, 30)], ways: [way(0, 1, 1, 0), way(1, 2), way(2, 3, 1, 0)] });
  const across = { x: 100, y: 30 };
  const round = findRoute(block, { x: 10, y: 0 }, across)!;
  expect(round.metres).toBeCloseTo(490 + 30 + 400);
  expect(follow(round, { x: 95, y: 0 }, across)).toBeUndefined();
});
test("a known way is left by taking off or by driving on another level", () => {
  const goal = { x: 200, y: 95 };
  const r = findRoute(net, { x: 0, y: 0, z: 0 }, goal)!;
  expect(follow(r, { x: 50, y: 0, z: 2 }, goal)).toBeDefined();
  expect(follow(r, { x: 50, y: 0, z: 12 }, goal)).toBeUndefined();
  expect(follow(r, { x: 50, y: 0, z: 60 }, goal)).toBeUndefined();
});
test("a road too far from you doesn't hide the one beside you", () => {
  const two = network({ places: [place(0, 0), place(600, 0), place(110, 190), place(600, 190)], ways: [way(0, 1), way(2, 3)] });
  expect(findRoute(two, { x: 0, y: 100 }, { x: 500, y: 190 })?.points[0]).toMatchObject({ x: 0, y: 0 });
});
test("draws from you when you are on the road, and dots to and from it when not", () => {
  const way = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
  ];
  expect(drawn({ x: 0, y: 5 }, way, { x: 100, y: 5 })).toEqual({ road: [{ x: 0, y: 5 }, ...way], off: [] });
  const [me, goal] = [
    { x: 0, y: 60 },
    { x: 100, y: 70 },
  ];
  // at speed the arrow glides behind, which is not off the road
  expect(drawn({ x: 0, y: 0 }, way, way[1]!, { x: -40, y: 0 })).toEqual({ road: [{ x: -40, y: 0 }, ...way], off: [] });
  expect(drawn(me, way, goal)).toEqual({
    road: way,
    off: [
      [me, way[0]],
      [way[1], goal],
    ],
  });
});
