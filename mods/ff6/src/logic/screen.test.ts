import { expect, test } from "vitest";
import { pickTab } from "./screen.ts";
import { hint, steps } from "./steps.ts";

test("a fight takes the screen and gives it back", () => {
  expect(pickTab({ fighting: true, map: 1 })).toBe("battle");
  expect(pickTab({ fighting: false, map: 1 }, { tab: "battle", at: { fighting: true, map: 1 } })).toBe("map");
  expect(pickTab({ fighting: true, map: 1 }, { tab: "magic", at: { fighting: false, map: 1 } })).toBe("battle");
  expect(pickTab({ fighting: true, map: 1 }, { tab: "magic", at: { fighting: true, map: 1 } })).toBe("magic");
});

test("Magic stays open when the party walks on", () => {
  expect(pickTab({ fighting: false, map: 2 }, { tab: "magic", at: { fighting: false, map: 1 } })).toBe("magic");
});

test("shows how far the connection has come", () => {
  expect(steps("waiting", 3).map((s) => s.state)).toEqual(["now", "later", "later", "later"]);
  expect(steps("connected", 3).map((s) => s.state)).toEqual(["done", "done", "done", "now"]);
  expect(hint("connected", 1, true)).toContain("switched itself off");
});
