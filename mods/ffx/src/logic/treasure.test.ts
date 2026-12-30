import { expect, test } from "vitest";
import type { Tables } from "../art/tables.ts";
import { listTreasures, taken } from "./treasure.ts";

const tables: Tables = { fiends: [], prize: (id) => (id === 1 ? { text: "Ether", icon: 23 } : id === 2 ? { text: "500 gil" } : undefined) };
const chest = (id: number, got: boolean, x = 0) => ({ kind: "chest" as const, x, z: 0, holds: [{ id, got }] });

test("those still closed come first, and the dark ones are not given away", () => {
  const list = listTreasures([chest(1, true), chest(2, false, 1), chest(1, false, 99)], tables, (p) => p.x < 50);
  expect(list.map((t) => [t.text, t.got])).toEqual([
    ["500 gil", false],
    ["Ether", true],
  ]);
});

test("without the game's words it is still a treasure", () => {
  expect(listTreasures([chest(1, false)], undefined, () => true)[0]).toMatchObject({ text: "Treasure", got: false });
  expect(listTreasures([{ ...chest(9, false), kind: "person" }], tables, () => true)[0]).toMatchObject({ text: "A gift", person: true });
});

test("of several at one place none is promised, and one taken is not all taken", () => {
  const several = (...got: boolean[]) => listTreasures([{ ...chest(1, false), holds: got.map((g, i) => ({ id: i + 1, got: g })) }], tables, () => true)[0];
  expect(several(false, false)).toMatchObject({ text: "Treasure", got: false });
  expect(several(false, true)).toMatchObject({ text: "500 gil", got: true, some: true });
  expect(several(true, true)?.some).toBeUndefined();
});

test("a chest that can hold one of many is never named, not even when it was taken", () => {
  const omega = (got: boolean) => listTreasures([{ ...chest(1, got), holds: [{ id: 1, got, oneOf: true }] }], tables, () => true)[0];
  expect(omega(false)).toEqual({ x: 0, z: 0, text: "Treasure", got: false, person: false });
  expect(omega(true)).toEqual({ x: 0, z: 0, text: "Treasure", got: true, person: false });
});

test("without hints only what was taken is told, and not that more may be there", () => {
  const list = listTreasures([chest(1, false), { ...chest(1, true), holds: [{ id: 1, got: true }, { id: 2, got: false }] }], tables, () => true); // prettier-ignore
  expect(taken(list)).toEqual([{ x: 0, z: 0, text: "Ether", icon: 23, got: true, person: false }]);
});
