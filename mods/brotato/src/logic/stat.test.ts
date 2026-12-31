import { expect, test } from "vitest";
import { changed, shown } from "./stat.ts";

test("values as the game writes them", () => {
  expect(["stat_armor", "stat_evolution"].map((key) => shown({ key, value: -3 }).text)).toEqual(["-3", "3"]);
  expect(shown({ key: "stat_evolution", value: 3 }).colour).not.toBe(shown({ key: "stat_evolution", value: -3 }).colour);
  expect(shown({ key: "stat_armor", value: 0 }).colour).toBeUndefined();
  expect(shown({ key: "stat_armor", value: undefined }).text).toBe("?");
});

test("the long list holds what is not zero", () => {
  expect(
    changed([
      { key: "a", name: "A", value: 0 },
      { key: "b", name: "B", value: -5, less: true },
    ]).map((s) => s.key),
  ).toEqual(["b"]);
});
