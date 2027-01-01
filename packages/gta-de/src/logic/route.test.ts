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
test("to a house in a yard it goes in by the path, though another street is as near", () => {
  // streets behind the house (y 100) and west of it (x 0); the path comes from the west pavement. Another ends at a wall, a third runs under a bridge
  const streets: Roads = {
    places: [place(0, -300), place(0, 100), place(300, 100), place(20, 60, 12), place(20, -60, 12)],
    ways: [way(0, 1), way(1, 2), way(3, 4)],
  };
  const yard: Roads = { places: [place(60, 62), place(20, 58), place(7, 58), place(7, 90), place(80, 62)], ways: [way(0, 1, 0, 0), way(1, 2, 0, 0), way(2, 3, 0, 0), way(0, 4, 0, 0)] }; // prettier-ignore
  const house = { x: 62, y: 65 };
  const me = { x: 0, y: -200 };
  const r = findRoute(
    network(streets, yard, () => true),
    me,
    house,
  )!;
  expect(spots(r)).toEqual([
    [0, -200],
    [0, 58],
    [7, 58],
    [20, 58],
    [60, 62],
  ]);
  expect(r.beyond).toBeCloseTo(Math.hypot(2, 3));
  expect(r.metres).toBeCloseTo(258 + 7 + 13 + Math.hypot(40, 4) + Math.hypot(2, 3));
  expect(follow(r, { x: 0, y: 0 }, house)!.metres).toBeCloseTo(r.metres - 200);
  // and out again the same way, but not when you fly over it
  const back = findRoute(
    network(streets, yard, () => true),
    { ...house, z: 1, heading: 90 },
    me,
  )!;
  expect(spots(back)).toEqual([...spots(r)!].reverse());
  expect(back.metres).toBeCloseTo(r.metres);
  expect(
    findRoute(
      network(streets, yard, () => true),
      { ...house, z: 20 },
      me,
    )!.points[0],
  ).toMatchObject({ x: 62, y: 100 });
  // without paths, or with none near the house: the street nearest to it
  for (const paths of [undefined, { places: [place(300, 300)], ways: [] }])
    expect(
      findRoute(
        network(streets, paths, () => true),
        me,
        house,
      )!.points.at(-1),
    ).toMatchObject({ x: 62, y: 100 });
  // over open ground you go straight from the nearest street, as in the games, unless the yard lies higher or lower
  for (const open of [network(streets, yard, () => false), network(streets, yard)]) {
    expect(findRoute(open, me, house)!.points.at(-1)).toMatchObject({ x: 62, y: 100 });
    expect(findRoute(open, { ...house, z: 1 }, me)!.points[0]).toMatchObject({ x: 62, y: 100 });
    expect(spots(findRoute(open, { ...house, z: 4 }, me))).toEqual([...spots(r)!].reverse());
  }
  // a goal beside a street needs no path
  expect(
    findRoute(
      network(streets, yard, () => true),
      me,
      { x: 62, y: 90 },
    )!.points.at(-1),
  ).toMatchObject({ x: 62, y: 100 });
});
test("a path ends at a road you can get to, not at tracks that lead nowhere else", () => {
  // the street, and a golf course over the water with tracks of its own
  const course: Roads = { places: [place(0, 0), place(300, 0), place(50, 200), place(120, 200)], ways: [way(0, 1), way(2, 3)] };
  const paths: Roads = { places: [place(90, 205), place(95, 260)], ways: [way(0, 1, 0, 0)] };
  const r = findRoute(
    network(course, paths, () => true),
    { x: 0, y: 0 },
    { x: 95, y: 260 },
  )!;
  expect(spots(r)?.at(-1)).toEqual([95, 0]);
  expect(Math.round(r.beyond)).toBe(260);
  // with a path all the way from the street it is taken, past the tracks
  const all: Roads = { places: [place(90, 205), place(95, 260), place(90, 130), place(90, 60), place(90, 5), place(95, 110)], ways: [way(0, 2, 0, 0), way(2, 3, 0, 0), way(3, 4, 0, 0), way(5, 2, 0, 0)] }; // prettier-ignore
  expect(spots(findRoute(network(course, all, () => true), { x: 0, y: 0 }, { x: 95, y: 110 }))?.slice(-3)).toEqual([[90, 60], [90, 130], [95, 110]]); // prettier-ignore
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

test("the longest search on a map as large as San Andreas stays short", () => {
  // as many places and ways as there, a street every 50 m, and at both ends a yard behind a building, so that all parts of the search run
  const SIDE = 130;
  const GAP = 50;
  const grid: Roads = { places: [], ways: [] };
  for (let i = 0; i < SIDE * SIDE; i++) {
    const [column, row] = [i % SIDE, Math.floor(i / SIDE)];
    // not quite straight, as real streets are: otherwise all ways are equally long
    grid.places.push(place(column * GAP + ((i * 7) % 11), row * GAP + ((i * 5) % 13)));
    if (column) grid.ways.push(way(i - 1, i));
    if (row) grid.ways.push(way(i - SIDE, i));
  }
  const end = (SIDE - 1) * GAP;
  const yards: Roads = { places: [], ways: [] };
  for (const x of [-60, end + 20]) for (let i = 0; i < 50; i++) (yards.places.push(place(x + (i % 10) * 6, (x < 0 ? 0 : end) + i)), i && yards.ways.push(way(yards.places.length - 2, yards.places.length - 1))); // prettier-ignore
  const city = network(grid, yards, () => true);
  const [me, goal] = [
    { x: -62, y: 0 },
    { x: end + 76, y: end + 49 },
  ];
  const times = Array.from({ length: 12 }, () => {
    const from = performance.now();
    expect(findRoute(city, me, goal)!.metres).toBeGreaterThan(1.9 * end);
    return performance.now() - from;
  });
  // the quickest of them: a busy computer only makes some slower
  expect(Math.min(...times)).toBeLessThan(40);
});

test("no shorter way exists than the one found", () => {
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const SIDE = 12;
  for (let round = 0; round < 20; round++) {
    // streets every 100 m or so, a third of them missing
    const town: Roads = { places: [], ways: [] };
    for (let i = 0; i < SIDE * SIDE; i++) {
      town.places.push(place((i % SIDE) * 100 + random() * 60, Math.floor(i / SIDE) * 100 + random() * 60));
      if (i % SIDE && random() > 0.33) town.ways.push(way(i - 1, i));
      if (i >= SIDE && random() > 0.33) town.ways.push(way(i - SIDE, i));
    }
    const long = ({ from, to }: Roads["ways"][number]) => Math.hypot(town.places[from]!.x - town.places[to]!.x, town.places[from]!.y - town.places[to]!.y);
    const [first, last] = [town.ways[0]!.from, town.ways.at(-1)!.to];
    // every way again and again, until nothing gets shorter
    const shortest = town.places.map((_, i) => (i === first ? 0 : Infinity));
    for (let better = true; better;) {
      better = false;
      for (const w of town.ways)
        for (const [a, b] of [[w.from, w.to], [w.to, w.from]] as const) if (shortest[a]! + long(w) < shortest[b]! - 1e-9) ((shortest[b] = shortest[a]! + long(w)), (better = true)); // prettier-ignore
    }
    if (shortest[last] === Infinity) continue;
    expect(findRoute(network(town), town.places[first]!, town.places[last]!)!.metres).toBeCloseTo(shortest[last]!, 5);
  }
});
