import { expect, test } from "vitest";
import { slotsOf } from "./ori.ts";
import { inOrder, kindWord } from "./quests.ts";

test("worn shards first, then the empty slots", () => {
  expect(slotsOf({ slots: 3, shards: [[39, 2]] })).toEqual([{ type: 39, level: 2 }, undefined, undefined]);
  expect(
    slotsOf({
      shards: [
        [39, 1],
        [8, 1],
      ],
    }),
  ).toHaveLength(2); // number of slots unknown
  expect(slotsOf({ slots: 0, shards: [] })).toEqual([]);
  expect(slotsOf({ light: 5 })).toBeUndefined();
});

test("the followed quest leads", () => {
  const list = inOrder([
    { name: "rumour", kind: 2 },
    { name: "main", kind: 0 },
    { name: "side", kind: 1, followed: true },
  ]);
  expect(list.map((q) => q.name)).toEqual(["side", "main", "rumour"]);
  expect(list.map(kindWord)).toEqual(["Following", "Main quest", "Rumour"]);
});
