import { expect, test } from "vitest";
import { buildFont } from "./font.ts";
import { readTexture } from "./phyre.ts";
import { findFiend, readTables, readText } from "./tables.ts";

/** A made-up texture file: a header that names the format and size, then the pixels. */
function file(format: string, w: number, h: number, pixels: number[]) {
  const head = Buffer.alloc(300);
  head.write(format, 20);
  head.write("made-up.dds", 40);
  head.writeUInt32LE(w, 100);
  head.writeUInt32LE(h, 104);
  return new Uint8Array(Buffer.concat([head, Buffer.from(pixels)]));
}
const at = (p: { width: number; rgba: Uint8ClampedArray }, x: number, y: number) => [...p.rgba.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)];

test("DXT5: colours, soft alpha, and rows from the bottom up", () => {
  // the stored first row is half clear red, the others solid blue
  const block = [128, 255, 0, 0x90, 0x24, 0x49, 0x92, 0x24, 0x00, 0xf8, 0x1f, 0x00, 0x00, 0x55, 0x55, 0x55];
  const p = readTexture(file("DXT5", 4, 4, block));
  expect(at(p, 0, 3)).toEqual([255, 0, 0, 128]);
  expect(at(p, 0, 0)).toEqual([0, 0, 255, 255]);
  const half = readTexture(file("DXT5", 4, 4, block), true);
  expect(half).toMatchObject({ width: 2, height: 2 });
  expect(at(half, 0, 0)).toEqual([0, 0, 255, 255]);
});

test("DXT1 with a clear colour, and plain pixels", () => {
  const clear = readTexture(file("DXT1", 4, 4, [0, 0, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]));
  expect(at(clear, 1, 1)[3]).toBe(0);
  const plain = readTexture(file("ARGB8", 4, 4, Array.from({ length: 16 }, (_, i) => [i, 2, 3, 255]).flat()));
  expect(at(plain, 0, 3)).toEqual([3, 2, 0, 255]);
  expect(() => readTexture(new Uint8Array(100))).toThrow();
});

const code = (s: string) =>
  [...s].map((c) =>
    c >= "0" && c <= "9"
      ? 0x30 + Number(c)
      : c >= "A" && c <= "Z"
        ? c.charCodeAt(0) + 15
        : c >= "a" && c <= "z"
          ? c.charCodeAt(0) + 15
          : 0x3a + " !\"#$%&'()*+,-./:;<=>?".indexOf(c),
  );

test("the game's letters, without its colours", () => {
  expect(readText(Uint8Array.from([...code("Fire"), 3, 0x0a, 0x41, ...code("x2."), 0, ...code("no")]), 0)).toBe("Fire x2.");
});

/** Rows and texts behind them, as the game's tables are laid out. */
function table(size: number, rows: { bytes?: [number, number[]][]; texts: [number, string][] }[], first = 0) {
  const words: number[] = [];
  const body = Buffer.alloc(size * rows.length);
  rows.forEach((row, i) => {
    for (const [o, b] of row.bytes ?? []) body.set(b, i * size + o);
    for (const [o, s] of row.texts) {
      body.writeUInt16LE(words.length, i * size + o);
      words.push(...code(s), 0);
    }
  });
  const head = Buffer.alloc(20);
  head.writeUInt16LE(first, 8);
  head.writeUInt16LE(first + rows.length - 1, 10);
  head.writeUInt16LE(size, 12);
  head.writeUInt16LE(body.length, 14);
  return new Uint8Array(Buffer.concat([head, body, Buffer.from(words)]));
}
const rows = (...r: number[][]) => new Uint8Array(Buffer.concat([Buffer.alloc(20), Buffer.from(r.flat())]));
const hp = (n: number): [number, number[]] => [20, [n & 255, n >> 8]];

const tables = readTables({
  item: table(24, [{ texts: [[0, "Tonic"]], bytes: [[0x14, [22]]] }]),
  key: table(20, [{ texts: [[0, "Old Map"]] }]),
  monsters: [
    table(128, [
      {
        texts: [
          [0, "Slug"],
          [4, "Slow."],
          [12, "Salt it."],
        ],
        bytes: [hp(50)],
      },
      {
        texts: [
          [0, "Slug"],
          [4, "Big."],
          [12, "Scan not available."],
        ],
        bytes: [hp(900)],
      },
      {
        texts: [
          [0, "Moth"],
          [4, "-"],
          [12, "-"],
        ],
        bytes: [hp(7)],
      },
      ...["Has a rifle.", "Has a torch."].map((s) => ({
        texts: [
          [0, "Guard"],
          [4, "-"],
          [12, s],
        ] as [number, string][],
        bytes: [hp(300)],
      })),
      ...["-", "Flies.", "Flies."].map((s) => ({
        texts: [
          [0, "Bird"],
          [4, "-"],
          [12, s],
        ] as [number, string][],
        bytes: [hp(60)],
      })),
      {
        texts: [
          [0, "Mi'ihen Fang"],
          [12, "Bites."],
        ],
        bytes: [hp(120)],
      },
    ]),
  ],
  treasure: rows([0, 5, 0, 0], [2, 1, 0, 0x20], [2, 3, 0, 0x20], [5, 1, 1, 0], [10, 1, 0, 0xa0], [0, 0, 0, 0]),
  find: rows(Array(16).fill(0), [0, 5, 1, ...Array(13).fill(0)]),
});

test("treasures in words", () => {
  expect([0, 1, 2, 3, 4, 5, 99].map((id) => tables.prize(id)?.text)).toEqual([
    "500 gil",
    "Tonic",
    "3 Tonic",
    "Armor for Lulu",
    "Old Map",
    undefined,
    undefined,
  ]);
  expect(tables.prize(1)?.icon).toBe(22);
});

test("a fiend is known by name and health, and an empty text is none", () => {
  expect(findFiend(tables, "Slug", 50)?.advice).toBe("Salt it.");
  expect(findFiend(tables, "Slug", 900)?.advice).toBe("Big.");
  expect(findFiend(tables, "Slug", 51)).toBeUndefined();
  expect(findFiend(tables, "Moth", 8)).toMatchObject({ id: 2 });
  expect(findFiend(tables, "Moth", 8)?.advice).toBeUndefined();
  expect(findFiend(undefined, "Moth", 7)).toBeUndefined();
});

test("an apostrophe is the same one on both sides: the helper sends it straight, our texts have it curly", () => {
  expect(findFiend(tables, "Mi'ihen Fang", 120)?.advice).toBe("Bites.");
  expect(findFiend(tables, "Mi’ihen Fang", 120)?.advice).toBe("Bites.");
});

test("rows with the same name and health that disagree give no advice; one that is only silent does not count", () => {
  expect(findFiend(tables, "Guard", 300)).toEqual({ id: 3, name: "Guard", maxHp: 300 });
  expect(findFiend(tables, "Bird", 60)).toEqual({ id: 5, name: "Bird", maxHp: 60, advice: "Flies." });
});

test("Sensor's text is kept apart, and is missing where it says nothing", () => {
  expect(findFiend(tables, "Slug", 900)?.sensor).toBe("Big.");
  expect(findFiend(tables, "Moth", 8)?.sensor).toBeUndefined();
  const row = (name: string, sensor?: string) => ({ id: 1, name, maxHp: 9, ...(sensor && { sensor }) });
  const alike = (a?: string, b?: string) => findFiend({ fiends: [row("Imp", a), row("Imp", b)], prize: () => undefined }, "Imp", 9)?.sensor;
  expect([alike("A", "A"), alike("A", "B"), alike("A")]).toEqual(["A", "", undefined]);
});

test("the font has every letter, and a traced one keeps its hole", () => {
  const sheet = { width: 512, height: 1024, rgba: new Uint8ClampedArray(512 * 1024 * 4) };
  /* a ring in the cell of "0" */
  for (let y = 10; y < 40; y++) for (let x = 5; x < 35; x++) if (x < 12 || x > 27 || y < 17 || y > 32) sheet.rgba[(y * 512 + x) * 4 + 3] = 255;
  const font = new DataView(buildFont([sheet, sheet], new Uint8Array(300).fill(30)));
  const find = (tag: string) => {
    for (let i = 0; i < font.getUint16(4); i++) {
      const o = 12 + 16 * i;
      if (String.fromCharCode(...[0, 1, 2, 3].map((k) => font.getUint8(o + k))) === tag) return font.getUint32(o + 8);
    }
    throw new Error(tag);
  };
  const glyphs = font.getUint16(find("maxp") + 4);
  expect(glyphs).toBe(104);
  const loca = find("loca");
  const outlines = Array.from({ length: glyphs }, (_, i) =>
    font.getUint32(loca + 4 * i) === font.getUint32(loca + 4 * i + 4) ? 0 : font.getInt16(find("glyf") + font.getUint32(loca + 4 * i)),
  );
  expect(Math.max(...outlines)).toBe(2);
  expect(font.getUint32(find("head") + 12)).toBe(0x5f0f3cf5);
});
