import { expect, test } from "vitest";
import { pickTab, stillHolds, type Moment, type Tap } from "./screen.ts";
import { hint, steps } from "./steps.ts";

test("a fight takes the screen and gives it back", () => {
  expect(pickTab({ fighting: true })).toBe("battle");
  expect(pickTab({ fighting: false }, { tab: "battle", at: { fighting: true } })).toBe("map");
  expect(pickTab({ fighting: true }, { tab: "magic", at: { fighting: false } })).toBe("battle");
  expect(pickTab({ fighting: true }, { tab: "magic", at: { fighting: true } })).toBe("magic");
});

test("Magic stays open when the party walks on", () => {
  expect(pickTab({ fighting: false }, { tab: "magic", at: { fighting: false } })).toBe("magic");
});

test("a tab tapped in one fight is forgotten with that fight", () => {
  let tap: Tap | undefined = { tab: "magic", at: { fighting: true } };
  const next = (now: Moment) => pickTab(now, (tap = stillHolds(now, tap)));
  expect([true, true, false, false, true].map((fighting) => next({ fighting }))).toEqual(["magic", "magic", "map", "map", "battle"]);
  tap = { tab: "magic", at: { fighting: false } };
  expect([false, true, false].map((fighting) => next({ fighting }))).toEqual(["magic", "battle", "map"]);
});

test("shows how far the connection has come", () => {
  expect(steps("waiting", 3).map((s) => s.state)).toEqual(["now", "later", "later", "later"]);
  expect(steps("connected", 3).map((s) => s.state)).toEqual(["done", "done", "done", "now"]);
  expect(hint("connected", 1, { brake: true })).toContain("switched itself off");
  expect(hint("connected", 4, { stopped: true })).toContain("stopped reading");
});
