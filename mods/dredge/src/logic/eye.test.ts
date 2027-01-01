import { expect, test } from "vitest";
import { look } from "./eye.ts";

test("the eye changes where the game's does", () => {
  const iris = (calm: number) => look(calm).iris;
  expect([1, 0.9].map((calm) => look(calm).open)).toEqual([0, 0]);
  expect([0.88, 0.76].map(iris)).toEqual(["#307580", "#307580"]);
  expect([0.74, 0.62, 0.52].map(iris)).toEqual(["#4b5e40", "#4b5e40", "#4b5e40"]);
  expect([0.48, 0.4, 0.26].map(iris)).toEqual(["#a64800", "#a64800", "#a64800"]);
  expect([0.24, 0.06, 0].map(iris)).toEqual(["#c8002e", "#c8002e", "#c8002e"]);
});

test("the lids only open further as calm goes", () => {
  const open = [1, 0.8, 0.6, 0.4, 0.1].map((calm) => look(calm).open);
  expect(open).toEqual([...open].sort((a, b) => a - b));
});
