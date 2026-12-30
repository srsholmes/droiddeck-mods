import { expect, test } from "vitest";
import type { Crest } from "../protocol.ts";
import { ring, sorted } from "./crest.ts";

const tool = (id: string, kind: Crest["tools"][number]["kind"]) => ({ id, name: id, text: "", kind, pic: "" });
const slot = (x: number, y: number, extra?: boolean) => ({ x, y, kind: "red" as const, locked: false, extra });
const crest = (slots: Crest["slots"], w?: number, h?: number): Crest => ({ name: "", text: "", pic: "", w, h, slots, tools: [] });

test("skills first, then the game's order within a kind", () => {
  expect(sorted([tool("b", "blue"), tool("r2", "red"), tool("s", "skill"), tool("r1", "red")]).map((t) => t.id)).toEqual(["s", "r2", "r1", "b"]);
});

test("slots stay whole inside the box, up is up", () => {
  const { slots } = ring(crest([slot(0, 2), slot(1, 0), slot(-1, -2)]), 200, 200, 40);
  expect(slots.map((s) => [s.x, s.y])).toEqual([
    [100, 20],
    [140, 100],
    [60, 180],
  ]);
});

test("slots and picture share one scale", () => {
  const { slots, art } = ring(crest([slot(1, 0)], 4, 4), 200, 200, 40);
  expect(art).toEqual({ x: 0, y: 0, w: 200, h: 200 });
  expect(slots[0]!.x).toBe(150);
});

test("a picture whose middle is not the middle of the slots", () => {
  const { slots, art } = ring({ ...crest([slot(0, 0)], 4, 2), y: 1 }, 400, 200, 40);
  expect(art).toEqual({ x: 100, y: 0, w: 200, h: 100 });
  expect(slots[0]).toMatchObject({ x: 200, y: 100 });
});

test("extra slots are not on the ring, and an empty crest is no problem", () => {
  expect(ring(crest([slot(5, 5, true)]), 200, 100, 40)).toEqual({ art: undefined, slots: [] });
  expect(ring(crest([slot(0, 0)]), 200, 100, 40).slots[0]).toMatchObject({ x: 100, y: 50 });
});
