import { expect, test } from "vitest";
import { current, missing } from "./current.ts";

const status = (load: number, parts: Record<string, "ok" | "off" | "waiting"> = {}, stage: "title" | "playing" | "stopped" = "playing") => ({
  stage,
  load,
  parts,
  slowest: {},
});
const flock = { load: 1, list: [] };

test("what belongs to another save, or to none, does not count", () => {
  expect(current(flock, "flock", status(1))).toBe(flock);
  expect(current(flock, "flock", status(2))).toBeUndefined();
  expect(current(flock, "flock", status(1, {}, "title"))).toBeUndefined();
  expect(current(flock, "flock", undefined)).toBeUndefined();
});

test("a part that is off stops counting, wherever it is drawn", () => {
  expect(current(flock, "flock", status(1, { flock: "off" }))).toBeUndefined();
  expect(current(flock, "flock", status(1, { map: "off" }))).toBe(flock);
  expect(
    missing(
      [
        ["flock", "Followers"],
        ["stores", "Stores"],
      ],
      status(1, { stores: "off", map: "off" }),
    ),
  ).toEqual(["Stores"]);
});
