import { expect, test } from "vitest";
import { waitFor } from "./view.ts";

test("a loading screen and a quiet link keep the last screen", () => {
  expect(waitFor("connected", "playing", true)).toBeUndefined();
  expect(waitFor("connected", "loading", true)).toBeUndefined();
  expect(waitFor("stale", "playing", true)).toBeUndefined();
});

test("everything else has a screen of its own", () => {
  expect(waitFor("waiting", "playing", true)).toBe("link");
  expect(waitFor("connected", undefined, false)).toBe("starting");
  expect(waitFor("connected", "playing", false)).toBe("reading");
  expect(waitFor("connected", "loading", false)).toBe("loading");
  for (const stage of ["menu", "other", "unsupported", "stopped"] as const) expect(waitFor("connected", stage, true)).toBe(stage);
});
