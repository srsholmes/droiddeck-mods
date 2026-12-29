import { expect, test } from "vitest";
import { besideLife } from "./vitals.tsx";

test("Death Defiances: a number from two, the icon alone for the last, nothing when they are gone or unknown", () => {
  expect([3, 2, 1, 0, undefined].map(besideLife)).toEqual(["x3", "x2", "", undefined, undefined]);
});
