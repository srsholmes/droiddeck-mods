import { expect, test } from "vitest";
import { moved, START, tapped } from "./tabs.ts";

test("the page turns to a crusade once and back to where it was", () => {
  const out = moved(tapped(START, "flock"), true);
  expect(out.tab).toBe("crusade");
  expect(moved(out, false).tab).toBe("flock");
});

test("a tap during a crusade stands", () => {
  const looked = tapped(moved(START, true), "flock");
  expect(moved(looked, true)).toBe(looked);
  expect(moved(looked, false).tab).toBe("flock");
});

test("Setup is never taken away", () => {
  const setup = tapped(START, "setup");
  expect(moved(setup, true).tab).toBe("setup");
  expect(moved(moved(setup, true), false).tab).toBe("setup");
});

test("switched off, the page never turns by itself", () => {
  const out = moved(START, true, false);
  expect(out.tab).toBe("cult");
  expect(moved(tapped(out, "crusade"), false, false).tab).toBe("crusade");
});
