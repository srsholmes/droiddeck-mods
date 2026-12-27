import { expect, test } from "vitest";
import { hash } from "./art.ts";
import { layout, pick } from "./extract.ts";
import { iconFile, readNames } from "./names.ts";
import { lz4, readManifest, readPackage, type Sprite } from "./pkg.ts";

// A tiny package built here: one 2x2 plain atlas with one sprite, packed as LZ4 literals.
const i32 = (n: number, le = false) => {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setInt32(0, n, le);
  return [...b];
};
const f32 = (n: number) => {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setFloat32(0, n);
  return [...b];
};
const str = (s: string) => [s.length, ...new TextEncoder().encode(s)];
const literals = (d: number[]) => [0xf0, ...Array(Math.floor((d.length - 15) / 255)).fill(255), (d.length - 15) % 255, ...d];
const packed = (d: number[]) => {
  const p = literals(d);
  return Uint8Array.from([0x20, 0, 0, 7, 1, ...i32(p.length), ...p]);
};
const BGRA = [1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255, 10, 11, 12, 128];
const xnb = [0x58, 0x4e, 0x42, 0x77, 6, 0, 0, 0, 0, 0, ...i32(0, true), ...i32(2, true), ...i32(2, true), ...i32(1, true), ...i32(BGRA.length, true), ...BGRA];
const sub = [...str("Icon"), ...[1, 0, 1, 2, 3, 4, 10, 20].flatMap((n) => i32(n)), ...f32(1), ...f32(1)];
const manifest = packed([0xde, ...i32(0), ...i32(1), ...sub, 0xdd, ...str("Atlas"), 0xff]);
const file = packed([0xad, ...str("Atlas"), ...i32(xnb.length), ...xnb, 0xff]);

const reader = (bytes: Uint8Array, step: number) => {
  let at = 0;
  return { read: async () => (at >= bytes.length ? { done: true } : { done: false, value: bytes.subarray(at, (at += step)) }) };
};

test("reads a sprite out of a package that arrives in small pieces", async () => {
  const atlases = readManifest(manifest);
  expect(atlases).toMatchObject([{ name: "Atlas", subs: [{ name: "Icon", x: 1, y: 0, w: 1, h: 2, ow: 10, oh: 20 }] }]);
  const got: number[][] = [];
  const missing = await readPackage(reader(file, 7), new Map([["Atlas", atlases[0]!.subs]]), (_, rgba) => void got.push([...rgba]));
  expect(missing).toEqual([]);
  expect(got).toEqual([[6, 5, 4, 255, 12, 11, 10, 128]]);
});

test("a file that is not a package, or is cut short, is an error and not a picture", async () => {
  const wanted = new Map([["Atlas", readManifest(manifest)[0]!.subs]]);
  await expect(readPackage(reader(new Uint8Array(20), 20), wanted, () => {})).rejects.toThrow("LZ4");
  await expect(readPackage(reader(file.subarray(0, file.length - 9), 50), wanted, () => {})).rejects.toThrow("cut short");
});

test("lz4 repeats what it has already written", () => {
  const out = new Uint8Array(9);
  expect(lz4(Uint8Array.from([0x32, 97, 98, 99, 3, 0]), 6, out)).toBe(9);
  expect(new TextDecoder().decode(out)).toBe("abcabcabc");
});

const sprite = (s: Partial<Sprite>): Sprite => ({ name: "a", x: 0, y: 0, w: 50, h: 50, left: 10, top: 20, ow: 100, oh: 100, sx: 1, sy: 1, mip: false, ...s });

test("keeps the largest copy, and the trimmed border only when asked", () => {
  const best = pick([{ name: "s", subs: [sprite({ w: 5 }), sprite({ w: 60 })] }], () => ({ max: 50 }));
  expect(best.get("a")!.sprite.w).toBe(60);
  expect(layout(sprite({}), { max: 50, pad: true })).toEqual({ width: 50, height: 50, x: 5, y: 10, w: 25, h: 25 });
  expect(layout(sprite({}), { max: 500 })).toMatchObject({ width: 50, x: 0 });
});

test("finds icon files in the game's own list, in both games' spelling", () => {
  const names = readNames('{\n Name = "Boon_A"\n FilePath = "GUI\\A" }\n{\n Name = "Boon_B_Large"\n FilePath = "GUI\\B" }');
  expect([iconFile(names, "Boon_A"), iconFile(names, "Boon_B"), iconFile(names, "Boon_C_01")]).toEqual([
    "GUI\\A",
    "GUI\\B",
    "GUI\\Screens\\BoonIcons\\C_01_Large",
  ]);
});

test("another package list gives another stamp", () => expect(hash(Uint8Array.of(1, 2))).not.toBe(hash(Uint8Array.of(2, 1))));
