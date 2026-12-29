import { expect, test } from "vitest";
import type { Status } from "../protocol.ts";
import { stillAbove } from "./places.ts";

const status = (more: Partial<Status> = {}): Status => ({ stage: "playing", parts: { hornet: "ok" }, slowestMs: 1, ...more });

test("what the game still draws although the player moved it here", () => {
  expect(stillAbove([], status())).toEqual([]);
  expect(stillAbove(["health", "money"], status({ hidden: ["health", "money"] }))).toEqual([]);
  expect(stillAbove(["health", "money"], status({ hidden: ["money"] }))).toEqual(["health"]);
  expect(stillAbove(["money"], status())).toEqual(["money"]); // an older mod says nothing about it
});

test("nothing to say before a save is open", () => {
  expect(stillAbove(["money"], undefined)).toEqual([]);
  expect(stillAbove(["money"], status({ stage: "title" }))).toEqual([]);
  expect(stillAbove(["money"], status({ parts: { hornet: "waiting" } }))).toEqual([]);
});
