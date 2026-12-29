import { expect, test } from "vitest";
import type { Packed } from "../protocol.ts";
import { box, dollars, room, used, worth } from "./hold.ts";

const item = (more: Partial<Packed>): Packed => ({ pic: "item:x", kind: "fish", cells: [[0, 0]], turn: 0, ...more });

test("only known prices count, the others are named", () => {
  expect(worth([item({ worth: 12.5 }), item({ worth: 0 }), item({ unsold: true }), item({ kind: "gear" })])).toEqual({ sum: 12.5, known: 2, unsold: 1 });
  expect(worth([])).toEqual({ sum: 0, known: 0, unsold: 0 });
});

test("money", () => expect(dollars(1284.5)).toBe("$1,284.50"));

test("the box around an L", () =>
  expect(
    box(
      item({
        cells: [
          [3, 4],
          [2, 4],
          [3, 5],
        ],
      }),
    ),
  ).toEqual({ x: 2, y: 4, w: 2, h: 2 }));

test("the empty edge of a small hull is left out", () => {
  expect(used(["......", "..--..", ".-x--.", "......"])).toEqual({ x: 1, y: 1, w: 4, h: 2 });
  expect(used(["..", ".."])).toEqual({ x: 0, y: 0, w: 0, h: 0 });
});

test("room", () =>
  expect(
    room({
      kind: "hold",
      cells: [".-x", "---"],
      items: [
        item({
          cells: [
            [1, 0],
            [1, 1],
          ],
        }),
      ],
    }),
  ).toEqual({ all: 5, taken: 2 }));
