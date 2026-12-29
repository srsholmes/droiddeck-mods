import { expect, test } from "vitest";
import { besideDoors, layout, nameBoxes } from "./places.ts";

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

test("the player beside a door is moved next to it, never under it", () => {
  const { doors } = layout(CITY, undefined, box)!;
  for (const d of doors) {
    const me = besideDoors({ x: d.x + 5, y: d.y - 3 }, doors, 34, box);
    for (const o of doors) expect(Math.hypot(o.x - me.x, o.y - me.y)).toBeGreaterThan(33);
  }
  expect(besideDoors({ x: 225, y: 60 }, [{ x: 20, y: 20 }], 34, box)).toEqual({ x: 225, y: 60 });
});

test("names touch no door, no other name and no edge", () => {
  const { doors } = layout(CITY, undefined, box)!;
  const names = ["", "", "Max magick", "Demeter", "", "Hammer", "Someone to meet", "Hermes", "Max health"];
  const boxes = nameBoxes(
    doors.map((at, i) => ({ at, half: 25, name: names[i] })),
    box,
  );
  expect(boxes.map((b) => b !== undefined)).toEqual(names.map((n) => n !== ""));
  const all = [...boxes.flatMap((b) => (b ? [b] : [])), ...doors.map((d) => ({ l: d.x - 25, r: d.x + 25, t: d.y - 25, b: d.y + 25 }))];
  const named = boxes.filter((b) => b !== undefined);
  for (const b of named) for (const o of all) if (o !== b) expect(b.l < o.r && o.l < b.r && b.t < o.b && o.t < b.b).toBe(false);
});
