import { expect, test } from "vitest";
import { shelves } from "./gear.ts";

const EMPTY = { ammo: [], things: [], upgrades: [], keys: [] };

test("an empty bag has no shelves", () => {
  expect(shelves(EMPTY, {}, undefined)).toEqual([]);
});

test("sorted by when it is needed; one of a thing needs no number", () => {
  const list = shelves(
    {
      ammo: [
        { id: "bolt", n: 3, of: 15 },
        { id: "from a later version", n: 1 },
      ],
      things: [
        { kind: "blueprint", n: 1, name: "Plan" },
        { kind: "mission", n: 1, name: "Letter", icon: "Sheet" },
        { kind: "gadget", n: 2, name: "Tool" },
      ],
      upgrades: [{ name: "Boots" }],
      keys: [{ name: "Mill Key", text: "It is heavy." }],
    },
    { health: 0 },
    new Map([["DisAmmoType.Arrow", "Quill"]]),
  );
  expect(list.map((s) => [s.title, s.items.map((i) => i.name)])).toEqual([
    ["At hand", ["Health elixir", "Quill", "Tool"]],
    ["For the mission", ["Letter", "Mill Key"]],
    ["Built by Piero", ["Boots"]],
    ["Blueprints", ["Plan"]],
  ]);
  expect(list[0]!.items.map((i) => i.n)).toEqual([0, 3, 2]);
  expect(list[1]!.items[0]!.n).toBeUndefined();
  expect(list[1]!.items[1]!.text).toBe("It is heavy.");
  const keys = list.flatMap((s) => s.items.map((i) => i.key));
  expect(new Set(keys).size).toBe(keys.length);
});

test("a blueprint is filed as a resource, and known by its picture", () => {
  const things = [
    { kind: "resource" as const, n: 1, name: "Plan", icon: "BluePrint" },
    { kind: "resource" as const, n: 1, name: "Tool", icon: "Wrench" },
  ];
  expect(shelves({ ...EMPTY, things }, {}, undefined).map((s) => [s.title, s.items.map((i) => i.name)])).toEqual([
    ["For the mission", ["Tool"]],
    ["Blueprints", ["Plan"]],
  ]);
});

test("a thing keeps its key when another one is handed in, and two of a name have two", () => {
  const thing = (name: string) => ({ kind: "mission" as const, n: 1, name });
  const keys = (...names: string[]) => shelves({ ...EMPTY, things: names.map(thing) }, {}, undefined).flatMap((s) => s.items.map((i) => i.key));
  expect(keys("Letter", "Map", "Map")[1]).toBe(keys("Map")[0]);
  expect(new Set(keys("Map", "Map")).size).toBe(2);
});

test("an upgrade's text leaves out the button, which comes as a name of the game's own", () => {
  const upgrades = [
    { name: "Lens", text: "Lets you see far. Press `GBA_Zoom` to zoom." },
    { name: "Boots", text: "You walk. Quietly." },
    { name: "Switch", text: "Press `GBA_Use`." },
  ];
  expect(shelves({ ...EMPTY, upgrades }, {}, undefined)[0]?.items.map((i) => i.text)).toEqual(["Lets you see far.", "You walk. Quietly.", undefined]);
});
