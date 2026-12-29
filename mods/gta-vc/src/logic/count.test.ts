import { expect, test } from "vitest";
import { foundOf } from "./count.ts";

test("found of a kind; not known stays not known", () => {
  const groups = [
    { kind: "packages", total: 100, found: 34, left: 66, items: [] },
    { kind: "rampages", total: 35, items: [] },
  ];
  expect(foundOf(groups, "packages")).toEqual({ found: 34, total: 100 });
  expect(foundOf(groups, "rampages")).toBeUndefined();
  expect(foundOf(groups, "jumps")).toBeUndefined();
});
