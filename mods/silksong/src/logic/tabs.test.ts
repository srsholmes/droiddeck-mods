import { expect, test } from "vitest";
import type { Crest, Status, Tasks } from "../protocol.ts";
import { shownTabs } from "./tabs.ts";

const status = (parts: Status["parts"]): Status => ({ stage: "playing", parts, slowestMs: 1 });
const crest = (n: number) => ({ tools: Array.from({ length: n }) }) as Crest;
const tasks = (n: number) => ({ list: Array.from({ length: n }) }) as Tasks;

test("the first minutes: only the map", () => expect(shownTabs(status({}), crest(0), tasks(0))).toEqual(["map", "setup"]));
test("each one with its first thing", () => {
  expect(shownTabs(status({}), crest(1), tasks(0))).toEqual(["map", "crest", "setup"]);
  expect(shownTabs(status({}), crest(0), tasks(1))).toEqual(["map", "tasks", "setup"]);
});
test("one that cannot be read says so", () => expect(shownTabs(status({ crest: "off" }), undefined, undefined)).toEqual(["map", "crest", "setup"]));
