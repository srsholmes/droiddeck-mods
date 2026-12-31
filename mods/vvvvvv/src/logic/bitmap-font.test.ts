import { expect, test } from "vitest";
import { glyphsOf, lettersOf, makeFont, outlines } from "./bitmap-font.ts";

const meta = (size = 8) =>
  `<font_metadata><width>${size}</width><height>8</height><chars><range start="0x20" end="0x22"/><range start="0x41" end="0x41"/></chars><special><range start="0xEB00" end="0xEB01"/></special></font_metadata>`;

test("the letters of a .fontmeta, in the order of its picture", () => {
  expect(lettersOf(meta())).toEqual([0x20, 0x21, 0x22, 0x41]);
  expect(lettersOf(meta(12))).toBeUndefined();
  expect(lettersOf("<nonsense>")).toBeUndefined();
});
test("letters are cut out row by row; one below the picture is left out", () => {
  const rgba = new Uint8ClampedArray(16 * 8 * 4);
  rgba[4 * (16 * 2 + 8) + 3] = 255; // the left point in the third row of the second letter
  const glyphs = glyphsOf(rgba, 16, [65, 66, 67]);
  expect([...glyphs.keys()]).toEqual([65, 66]);
  expect(glyphs.get(66)).toEqual([0, 0, 0x80, 0, 0, 0, 0, 0]);
});
test("outlines: a bar, a ring with its hole, and two points that only touch", () => {
  expect(outlines([0xe0, 0, 0, 0, 0, 0, 0, 0])).toEqual([
    [
      [0, 0],
      [3, 0],
      [3, 1],
      [0, 1],
    ],
  ]);
  const ring = outlines([0xe0, 0xa0, 0xe0, 0, 0, 0, 0, 0]);
  expect(ring.map((l) => l.length)).toEqual([4, 4]);
  expect(outlines([0x80, 0x40, 0, 0, 0, 0, 0, 0]).map((l) => l.length)).toEqual([4, 4]);
  expect(outlines([0, 0, 0, 0, 0, 0, 0, 0])).toEqual([]);
});
test("the font has all its tables, whole and in order, and every sum is right", () => {
  const view = new DataView(
    makeFont(
      new Map([
        [0x41, [0x18, 0x3c, 0x66, 0x7e, 0x66, 0x66, 0x66, 0]],
        [0x42, [0x7c, 0x66, 0x66, 0x7c, 0x66, 0x66, 0x7c, 0]],
        [0x20, [0, 0, 0, 0, 0, 0, 0, 0]],
      ]),
      "Test",
    ),
  );
  const tables = Array.from({ length: view.getUint16(4) }, (_, i) => {
    const at = 12 + 16 * i;
    const tag = String.fromCharCode(...[0, 1, 2, 3].map((k) => view.getUint8(at + k)));
    return { tag, sum: view.getUint32(at + 4), offset: view.getUint32(at + 8), length: view.getUint32(at + 12) };
  });
  expect(tables.map((t) => t.tag)).toEqual(["OS/2", "cmap", "glyf", "head", "hhea", "hmtx", "loca", "maxp", "name", "post"]);
  const sizes = Object.fromEntries(tables.map((t) => [t.tag, t.length]));
  expect(sizes).toMatchObject({ "OS/2": 96, head: 54, hhea: 36, hmtx: 16, loca: 20, maxp: 32, post: 32 });
  for (const t of tables) {
    let sum = 0;
    for (let i = 0; i < Math.ceil(t.length / 4); i++) sum = (sum + view.getUint32(t.offset + 4 * i)) >>> 0;
    expect(sum, t.tag).toBe(t.sum);
  }
});
