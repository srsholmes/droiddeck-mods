import { expect, test } from "vitest";
import { clock, silence, silentFor, since } from "./silence.ts";

test("a short pause gets a word, a long one says how old the page is", () => {
  expect(silence("connected", 60).kind).toBe("live");
  expect(silence("stale", 7).kind).toBe("brief");
  expect(silence("stale", 75)).toMatchObject({ kind: "old", text: "Your run as it was 1:15 ago" });
  expect(silence("waiting", 3)).toMatchObject({ kind: "lost", title: "No signal for 0:03" });
  expect(clock(605.4)).toBe("10:05");
});

test("a new silence starts at its own time, not at that of the one before", () => {
  const first = since("stale", 10_000);
  expect(silentFor("stale", first, 74_000)).toBe(70);
  expect(since("connected", 80_000)).toBeUndefined();
  expect(silentFor("stale", undefined, 90_000)).toBe(6);
  expect(silentFor("waiting", first, 90_000)).toBe(0);
});
