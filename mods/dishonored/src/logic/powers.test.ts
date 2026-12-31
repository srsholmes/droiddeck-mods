import { expect, test } from "vitest";
import { firstPower, levels, powers } from "./powers.ts";
import type { Words } from "./words.ts";

const words: Words = new Map([
  ["DisUISelectionType.Blink", "Hop"],
  ["DisUISelectionType.Blink_1_Description", "- Near."],
  ["DisUISelectionType.Blink_2_Description", "- Far.\\r\\rTips"],
]);
const blink = { id: "Blink", level: 1, active: true, cost: 3 };
const kill = { id: "ShadowKill", level: 0, active: false, cost: 2 };

test("in the journal's order, with the game's name when it is read", () => {
  const all = powers([kill, { ...kill, id: "Unheard" }, blink], words);
  expect(all.map((p) => p.name)).toEqual(["Hop", "Shadow Kill"]);
  expect(firstPower([...all].reverse())?.id).toBe("Blink");
  expect(firstPower(powers([kill], words))?.id).toBe("ShadowKill");
  expect(firstPower([])).toBeUndefined();
});

test("what it does now and what the next level costs", () => {
  expect(levels(blink, words)).toEqual({ now: { title: "Level I", text: "Near." }, next: { title: "Level II", text: "Far.", cost: 3 } });
  expect(levels({ ...blink, level: 2 }, words)).toEqual({ now: { title: "Level II", text: "Far." } });
  expect(levels(kill, undefined)).toEqual({ next: { title: "Level I", text: undefined, cost: 2 } });
});
