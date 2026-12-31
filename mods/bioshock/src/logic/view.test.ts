import { expect, test } from "vitest";
import { waitFor } from "./view.ts";

test("a screen of its own until the game has something to show", () => {
  expect(waitFor("waiting", "playing", true)).toBe("link");
  expect(waitFor("connected", undefined, false)).toBe("starting");
  expect(waitFor("connected", "menu", true)).toBe("menu");
  expect(waitFor("connected", "playing", false)).toBe("reading");
  expect(waitFor("connected", "playing", true)).toBeUndefined();
  expect(waitFor("connected", "unsupported", true)).toBe("unsupported");
});

test("the last screen stays while the game loads or is quiet", () => {
  expect(waitFor("connected", "loading", true)).toBeUndefined();
  expect(waitFor("connected", "loading", false)).toBe("loading");
  expect(waitFor("stale", "playing", true)).toBeUndefined();
});
