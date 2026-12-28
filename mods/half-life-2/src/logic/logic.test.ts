import { expect, test } from "vitest";
import { CACHES } from "../data/caches.ts";
import { chapterOf, isMenuMap } from "../data/chapters.ts";
import { advice, isLow } from "./advice.ts";
import { cachesOfChapter, lastOpenTick, nearest } from "./finds.ts";

test("maps belong to the chapters the game says", () => {
  const key = (m: string) => chapterOf(m)?.key;
  expect(
    [
      "d1_trainstation_01",
      "d1_trainstation_05",
      "d1_canals_05",
      "d1_canals_06",
      "d1_canals_13",
      "d2_prison_01",
      "d2_prison_06",
      "d3_c17_01",
      "d3_c17_08",
      "d3_c17_12b",
    ].map(key),
  ).toEqual(["1", "2", "3", "4", "4", "8", "9a", "9a", "10", "11"]);
  expect(key("ep1_citadel_00")).toBeUndefined();
  expect(isMenuMap("background03")).toBe(true);
});

test("all 45 caches have a chapter", () => {
  expect(CACHES).toHaveLength(45);
  expect(new Set(CACHES.map((c) => c.id)).size).toBe(45);
  expect(CACHES.every((c) => chapterOf(c.map))).toBe(true);
  expect(cachesOfChapter("4")).toHaveLength(10);
  expect(cachesOfChapter("12")).toHaveLength(0);
});

test("the nearest cache you have not found, on this map only", () => {
  const barn = CACHES.find((c) => c.id === "REDBARN")!;
  const at: [number, number, number] = [barn.at[0] + 1000, barn.at[1], barn.at[2] - 200 + 64];
  expect(nearest("d1_canals_06", at, new Set())).toEqual({ id: "REDBARN", metres: 19, level: "above" });
  expect(nearest("d1_canals_06", at, new Set(["REDBARN"]))?.id).not.toBe("REDBARN");
  expect(nearest("d1_canals_11", at, new Set())).toBeUndefined();
  expect(nearest("d1_canals_06", undefined, new Set())).toBeUndefined();
});

test("one floor up is above, one floor down is below, and the same floor is level", () => {
  const barn = CACHES.find((c) => c.id === "REDBARN")!;
  // The game prints where the eyes are: 64 units over the feet.
  const standing = (floor: number) => nearest("d1_canals_06", [barn.at[0], barn.at[1], barn.at[2] + floor + 64], new Set())?.level;
  expect([standing(-128), standing(0), standing(128)]).toEqual(["above", "level", "below"]);
});

test("the tick to undo is your last one here that the game has not listed itself", () => {
  const mine = new Set(["VENTCRAWL", "CANALSTUNNEL", "KLEINERSLAB"]);
  expect(lastOpenTick("3", mine, [])).toBe("CANALSTUNNEL");
  expect(lastOpenTick("3", mine, ["CANALSTUNNEL"])).toBe("VENTCRAWL");
  expect(lastOpenTick("3", mine, ["CANALSTUNNEL", "VENTCRAWL"])).toBeUndefined();
  expect(lastOpenTick("2", mine, [])).toBe("KLEINERSLAB");
  expect(lastOpenTick("5", mine, [])).toBeUndefined();
});

test("advice only when the gun in hand runs dry", () => {
  expect(advice({ type: "SMG1", clip: 45, stock: { SMG1: 100, Pistol: 10 } })).toBeNull();
  expect(advice({ stock: { Pistol: 10 } })).toBeNull();
  expect(advice({ type: "Buckshot", clip: 0, stock: { Buckshot: 0, Pistol: 75, "357": 9 } })).toBe("Empty. Most ammo left: magnum.");
  expect(advice({ type: "Pistol", clip: 2, stock: { Pistol: 1, SMG1: 0 } })).toBe("Nearly dry. Nothing else left either.");
  expect(isLow("Pistol", 0, undefined)).toBe(false);
  expect(isLow("RPG_Round", undefined, 1)).toBe(false);
});
