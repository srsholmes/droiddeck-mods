import { beforeEach, expect, test, vi } from "vitest";
import { marksOf, nearest } from "./marks.ts";

const save = (played: number, slot = 1, load = 1) => ({ slot, load, played });
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
    removeItem: (k: string) => kept.delete(k),
  });
});

test("the nearest mark within reach", () => {
  const marks = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
  ];
  expect(nearest(marks, 0.7, 0, 0.5)).toBe(marks[1]);
  expect(nearest(marks, 3, 0, 0.5)).toBeUndefined();
  expect(nearest(marks, -2, 2, 0.5, { x: -2, y: 2 })).toBe(marks[0]);
});

test("marks belong to one slot, and stay when the same game goes on", () => {
  localStorage.setItem("game.marks.1", JSON.stringify({ played: 90, list: [{ x: 1, y: 2 }] }));
  expect(marksOf("game", save(95))).toEqual([{ x: 1, y: 2 }]);
  expect(marksOf("game", save(95, 2))).toEqual([]);
});

test("a new game in the slot starts without them, and they are put aside", () => {
  localStorage.setItem("game.marks.1", JSON.stringify({ played: 90, list: [{ x: 1, y: 2 }] }));
  expect(marksOf("game", save(0))).toEqual([]);
  expect(JSON.parse(localStorage.getItem("game.marks.1.old")!).list).toEqual([{ x: 1, y: 2 }]);
  expect(marksOf("game", save(20))).toEqual([]);
});

test("marks of the first minutes do not come back in another game played later", () => {
  localStorage.setItem("game.marks.1", JSON.stringify({ played: 0, list: [{ x: 1, y: 2 }] }));
  expect(marksOf("game", save(300, 1, 2))).toHaveLength(1);
  expect(marksOf("game", save(0, 1, 3))).toEqual([]);
});

test("a whole game in one sitting is told from the next one, but loading the page again changes nothing", () => {
  localStorage.setItem("game.marks.1", JSON.stringify({ played: 0, load: 1, list: [{ x: 1, y: 2 }] }));
  expect(marksOf("game", save(0))).toHaveLength(1);
  expect(marksOf("game", save(0, 1, 2))).toEqual([]);
  // One more new game without marks does not take the place of those put aside.
  expect(marksOf("game", save(0, 1, 3))).toEqual([]);
  expect(JSON.parse(localStorage.getItem("game.marks.1.old")!).list).toEqual([{ x: 1, y: 2 }]);
});

test("something odd in the storage is no problem", () => {
  localStorage.setItem("game.marks.1", JSON.stringify({ played: 1, list: [null, { x: "a" }, { x: 1, y: 2 }] }));
  expect(marksOf("game", save(2))).toEqual([{ x: 1, y: 2 }]);
  localStorage.setItem("game.marks.1", "7");
  expect(marksOf("game", save(2))).toEqual([]);
});
