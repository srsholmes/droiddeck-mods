import { expect, test } from "vitest";
import { leftHere, readIcons, shown, withoutHints, withWells } from "./icons.ts";

const icons = readIcons([
  [0, 10, 20, 2],
  [0, 30, 20, 0],
  [0, 50, 20, 1],
  [17, 0, 0, 0],
  [2, 0, 0, 2],
  [3, 5, 0, 0],
  [13, 1000, 0, 2],
  [13, 2000, 0, 0],
  [99, 0, 0, 2],
]);

test("reads tenths and leaves out unknown kinds", () => {
  expect(icons).toHaveLength(8);
  expect(icons[0]).toEqual({ kind: 0, x: 1, y: 2, pickup: true, taken: false, known: true });
});

test("counts what is left, and how much of it the player's map shows", () =>
  expect(leftHere(icons)).toEqual([
    { kind: 0, many: "Keystones", left: 2, known: 1 },
    { kind: 17, many: "Spirit light", left: 1, known: 0 },
  ]));

test("never shows more than the game's map until asked", () => {
  const kinds = (chosen?: number, all = false) => shown(icons, chosen, all).map((s) => `${s.icon.kind}${s.lit ? "!" : ""}`);
  expect(kinds()).toEqual(["0", "2", "13"]);
  expect(kinds(0)).toEqual(["0!", "2", "13"]);
  expect(kinds(0, true)).toEqual(["0!", "0!", "2", "13"]); // the taken one stays away
});

test("wells: lit ones once and always, the others dark and only when the map has them", () => {
  const wells = shown(withWells(icons, [[1010, 5], [2010, 5]]), undefined, false).filter((s) => s.icon.kind === 13); // prettier-ignore
  expect(wells.map((w) => [w.icon.x, w.icon.dark])).toEqual([[101, undefined], [201, undefined]]); // prettier-ignore
  const none = shown(withWells(icons, []), undefined, false).filter((s) => s.icon.kind === 13);
  expect(none.map((w) => [w.icon.x, w.icon.dark])).toEqual([[100, true]]);
});

test("without hints only what the game's map shows is left", () => expect(withoutHints(icons).map((i) => i.kind)).toEqual([0, 2, 13]));
