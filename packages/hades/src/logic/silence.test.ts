import { expect, test } from "vitest";
import { clock, silence } from "./silence.ts";

test("a short pause gets a word, a long one says how old the page is", () => {
  expect(silence("connected", 60).kind).toBe("live");
  expect(silence("stale", 7).kind).toBe("brief");
  expect(silence("stale", 75)).toMatchObject({ kind: "old", text: "Your run as it was 1:15 ago" });
  expect(silence("waiting", 3)).toMatchObject({ kind: "lost", title: "No signal for 0:03" });
  expect(clock(605.4)).toBe("10:05");
});
