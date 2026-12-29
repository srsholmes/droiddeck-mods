import { expect, test } from "vitest";
import { arc, daylight, hour, isDay } from "./clock.ts";

test("both clocks", () => {
  expect(hour(0, true)).toBe("12:00 AM");
  expect(hour(0.5, true)).toBe("12:00 PM");
  expect(hour(21.6667 / 24, true)).toBe("9:40 PM");
  expect(hour(21.6667 / 24, false)).toBe("21:40");
  expect(hour(6.05 / 24, false)).toBe("06:03");
});

test("the last half minute is midnight, not 24:00", () => expect(hour(0.9999, false)).toBe("00:00"));

test("sun and moon cross the sky", () => {
  expect(isDay(0.25, 0.25, 0.75)).toBe(true);
  expect(isDay(0.75, 0.25, 0.75)).toBe(false);
  expect(arc(0.5, 0.25, 0.75)).toBeCloseTo(0.5);
  expect(arc(0, 0.25, 0.75)).toBeCloseTo(0.5);
  expect(arc(0.9, 0.25, 0.75)).toBeCloseTo(0.3);
});

test("light on the desk", () => {
  expect(daylight(0.5, 0.25, 0.75)).toEqual({ light: 1, low: 0 });
  expect(daylight(0, 0.25, 0.75)).toEqual({ light: 0, low: 0 });
  expect(daylight(0.25, 0.25, 0.75)).toEqual({ light: 0.5, low: 1 });
});
