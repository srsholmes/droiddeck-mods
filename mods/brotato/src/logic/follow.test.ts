import { expect, test } from "vitest";
import { type Phase, type Picked, still, tabFor } from "./follow.ts";

const walk = (phases: Phase[], picked: Picked) => {
  let now: Picked | undefined = picked;
  return phases.map((phase) => tabFor(phase, (now = still(phase, now))));
};

test("follows the game", () => {
  expect([tabFor("wave", undefined), tabFor("choice", undefined), tabFor("shop", undefined), tabFor(undefined, undefined)]).toEqual([
    "stats",
    "shop",
    "shop",
    "shop",
  ]);
});

test("a picked tab is forgotten when the run moves on, also for the next shop", () => {
  expect(walk(["shop", "wave", "shop"], { tab: "build", phase: "shop" })).toEqual(["build", "stats", "shop"]);
  expect(walk(["shop", "wave", "shop"], { tab: "setup", phase: "shop" })).toEqual(["setup", "setup", "setup"]);
});
