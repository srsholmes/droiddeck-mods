import { expect, test } from "vitest";
import { aside, boatPicture, inView, kept, LAST, letters, numbers, scaleOf, sector } from "./chart.ts";

const chart = { w: 1140, h: 900, cols: 19, rows: 15 };

test("the last step shows all of it", () => {
  expect(scaleOf(LAST, chart, { width: 570, height: 300 })).toBeCloseTo(1 / 3);
  expect(kept({ x: 400, y: 100 }, chart, LAST)).toEqual({ x: 0, y: 0 });
});

test("the boat stays in the middle, also south of the chart", () => {
  expect(kept({ x: 100, y: -700 }, chart, 1)).toEqual({ x: 100, y: -700 });
  expect(kept({ x: 9000, y: 0 }, chart, 1).x).toBeLessThan(1000);
});

test("sectors: A1 is the corner at the bottom left", () => {
  expect(
    letters(chart)
      .map((t) => t.text)
      .join(""),
  ).toBe("ABCDEFGHIJKLMNOPQRS");
  expect(letters(chart)[0]!.at).toBe(-540);
  const [first] = numbers(chart).filter((t) => t.text === "1");
  expect(first!.at).toBe(-420);
  expect(numbers(chart).at(-1)).toEqual({ at: 420, text: "15" });
  expect(sector({ x: -569, y: -449 }, chart)).toBe("A1");
  expect(sector({ x: 0, y: 0 }, chart)).toBe("J8");
  expect(sector({ x: 0, y: -451 }, chart)).toBe("J0");
  expect(sector({ x: 600, y: 0 }, chart)).toBeUndefined();
});

test("sixteen drawings of the boat", () => {
  expect(boatPicture(0)).toBe("boat:0");
  expect(boatPicture(22)).toBe("boat:1");
  expect(boatPicture(337)).toBe("boat:15");
});

test("a name is whole or not there", () => {
  const view = { width: 400, height: 300 };
  const name = { x: 100, y: 250, w: 90, h: 16 };
  expect(aside(name, view)).toEqual({ x: 0, y: 0 });
  expect(aside({ ...name, x: -10 }, view)).toEqual({ x: 13, y: 0 });
  expect(aside({ ...name, x: 320 }, view)).toEqual({ x: -13, y: 0 });
  expect(aside({ ...name, x: 380 }, view)).toBeUndefined();
  expect(aside({ ...name, y: 297 }, view)).toEqual({ x: 0, y: -6 });
  expect(aside({ ...name, y: 310 }, view)).toBeUndefined();
  expect(aside({ ...name, x: 260, y: 100 }, view)).toEqual({ x: -13, y: 0 }); // beside the knobs
  expect(inView(-30, 10, view)).toBe(true);
  expect(inView(-50, 10, view)).toBe(false);
});
