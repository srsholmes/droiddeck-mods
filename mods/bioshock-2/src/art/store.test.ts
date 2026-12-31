import type { Cut, Flash, Source } from "@mods/bioshock-files";
import { expect, test } from "vitest";
import { CORNER, FRAME, PARTS } from "./frame.ts";
import { readCut, roomsOf } from "./store.ts";

/** A sheet of 16x16 in BC1: each block has one colour, its row in red and its column in green. */
function sheet() {
  const bytes = new Uint8Array(100 + 16 * 8);
  for (let i = 0; i < 16; i++) {
    const colour = ((i >> 2) << 11) | ((i & 3) << 5);
    bytes.set([colour & 255, colour >> 8, colour & 255, colour >> 8], 100 + i * 8);
  }
  const asked: [number, number][] = [];
  const source: Source = { read: async (at, n) => (asked.push([at, n]), bytes.slice(at, at + n)), close() {} };
  return { source, asked };
}
const cut: Cut = { sheet: { id: 1, at: 100, length: 128, width: 16, height: 16, format: "bc1" }, x: 4, y: 6, width: 8, height: 5 };

test("a picture reads only the rows it lies on", async () => {
  const { source, asked } = sheet();
  const rgba = await readCut(source, cut);
  expect(asked).toEqual([[132, 64]]);
  expect(rgba).toHaveLength(8 * 5 * 4);
  expect(rgba[0]).toBe(8); // second row of blocks
  expect(rgba[1]).toBe(4); // second column
  expect(rgba[2 * 8 * 4]).toBe(16); // two lines further down is the third row
});
test("a part of a picture", async () => {
  const { source, asked } = sheet();
  expect(await readCut(source, cut, { x: 4, y: 2, width: 2, height: 2 })).toHaveLength(16);
  expect(asked).toEqual([[164, 32]]);
});

test("the frame has every part once, without a gap", () => {
  const { width, height } = FRAME;
  const area = PARTS.reduce((sum, { from }) => sum + from.width * from.height, 0);
  expect(area).toBe(width * height - (width - 2 * CORNER) * (height - 2 * CORNER));
  for (const { from, to } of PARTS) {
    expect(to.x + from.width).toBeLessThanOrEqual(width);
    expect(to.y + from.height).toBeLessThanOrEqual(height);
  }
});

test("the rooms of a map, without its lit twins, marks and dots", () => {
  const big = "M0 0L50 0L50 50L0 50Z";
  const drawings: Record<string, string> = { Pier: big, HL_Pier: big, GoalMarker: big, NormalClipHolder: big, Icon_Stairs_A: big, Dot: "M0 0L1 0L1 1L0 1Z" };
  const flash = { names: new Map(Object.keys(drawings).map((n, i) => [n, i])), drawing: (n: string) => [{ colour: "red", d: drawings[n]! }] } satisfies Pick<
    Flash,
    "names" | "drawing"
  >;
  expect([...roomsOf(flash).keys()]).toEqual(["pier"]);
});
