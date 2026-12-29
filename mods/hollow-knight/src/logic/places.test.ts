import { expect, test } from "vitest";
import type { Status } from "../protocol.ts";
import { stillAbove } from "./places.ts";

const status = (more: Partial<Status> = {}): Status => ({ stage: "playing", parts: { knight: "ok" }, slowestMs: 1, ...more });

test("what the game still draws although the player moved it here", () => {
  expect(stillAbove([], status())).toEqual([]);
  expect(stillAbove(["health", "geo"], status({ hidden: ["health", "geo"] }))).toEqual([]);
  expect(stillAbove(["health", "geo"], status({ hidden: ["geo"] }))).toEqual(["health"]);
  expect(stillAbove(["geo"], status())).toEqual(["geo"]); // an older mod says nothing about it
});

test("nothing to say before a save is open", () => {
  expect(stillAbove(["geo"], undefined)).toEqual([]);
  expect(stillAbove(["geo"], status({ stage: "title" }))).toEqual([]);
  expect(stillAbove(["geo"], status({ parts: { knight: "waiting" } }))).toEqual([]);
});
