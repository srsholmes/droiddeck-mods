import { expect, test } from "vitest";
import { layout } from "./places.ts";

const box = { width: 450, height: 230, margin: 25, gap: 50 };
/** The nine doors of Ephyra, measured on a picture of the game. */
const CITY = [
  [130, 485],
  [240, 405],
  [340, 715],
  [540, 615],
  [650, 265],
  [1210, 855],
  [1228, 735],
  [1380, 475],
  [1700, 705],
].map(([x, y]) => ({ x: x!, y: y! }));

test("nine doors keep their places, do not touch and stay inside", () => {
  const { doors, me } = layout(CITY, { x: 880, y: -5000 }, box)!;
  for (const [i, a] of doors.entries()) {
    expect(a.x).toBeGreaterThanOrEqual(25);
    expect(a.x).toBeLessThanOrEqual(425);
    expect(a.y).toBeGreaterThanOrEqual(25);
    expect(a.y).toBeLessThanOrEqual(205);
    for (const b of doors.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(48);
  }
  expect(doors[0]!.y).toBeGreaterThan(doors[1]!.y); // Aphrodite is lower left of Apollo
  expect(doors[5]!.y).toBeGreaterThan(doors[6]!.y); // the hammer is below the person
  expect(doors[8]!.x).toBe(Math.max(...doors.map((d) => d.x)));
  expect(me!.y).toBe(25); // the player may stand outside
});

test("no map without places", () => {
  expect(layout([{ x: 1, y: 1 }, {}], undefined, box)).toBeUndefined();
  expect(
    layout(
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
      ],
      undefined,
      box,
    ),
  ).toBeUndefined();
});

test("two doors on the same spot still come apart", () => {
  const { doors } = layout(
    [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    undefined,
    box,
  )!;
  expect(Math.abs(doors[0]!.x - doors[1]!.x)).toBeGreaterThan(48);
});
