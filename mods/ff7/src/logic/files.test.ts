// The player's own files the page reads: names, faces, and what an enemy carries.
import { expect, test } from "vitest";
import { toFf7 } from "../testing/made-up.ts";
import { lootOf, type EnemyType } from "./advice.ts";
import { fromLgp, itemName, readNames, readTex, type Names } from "./archive.ts";
import { Bytes } from "./bytes.ts";
import { markersFor, type Field } from "./markers.ts";
import { cutOut } from "./portrait.ts";

const u16 = (n: number) => [n & 255, n >> 8];
const u32 = (n: number) => [...u16(n & 0xffff), ...u16(n >>> 16)];

/** kernel2.bin: tables of text behind each other, packed. Packed here without any references. */
function kernel2(tables: number[][][]): Bytes {
  const plain = tables.flatMap((texts) => {
    let at = 2 * texts.length;
    const offsets = texts.flatMap((t) => (at += t.length) && u16(at - t.length));
    const body = [...offsets, ...texts.flat()];
    return [...u32(body.length), ...body];
  });
  const packed: number[] = [];
  for (let i = 0; i < plain.length; i += 8) packed.push(0xff, ...plain.slice(i, i + 8));
  return new Bytes(Uint8Array.from([...u32(packed.length), ...packed]));
}

test("reads names from kernel2.bin, also one that repeats a piece of earlier text", () => {
  const tables = Array.from({ length: 18 }, () => [toFf7("-")]);
  tables[9] = [toFf7("Cure"), toFf7("Bolt")];
  // "Potion", a long name, then "Hi-" and the first four letters of "Potion" again
  tables[10] = [toFf7("Potion"), toFf7("A".repeat(30)), [...toFf7("Hi-").slice(0, 3), 0xf9, 40, 0xff]];
  tables[14] = [toFf7("MP Plus")];
  const names = readNames(kernel2(tables));
  expect(names.attacks).toEqual(["Cure", "Bolt"]);
  expect(names.items).toEqual(["Potion", "A".repeat(30), "Hi-Poti"]);
  expect(names.materia).toEqual(["MP Plus"]);
  expect(() => readNames(kernel2(tables.slice(0, 5)))).toThrow("not the one we know");
});

const names: Names = { attacks: [], items: ["Potion"], weapons: ["Buster Sword"], armour: ["Bronze Bangle"], accessories: ["Power Wrist"], materia: [] };

test("items, weapons, armour and accessories share one row of numbers", () => {
  expect([0, 128, 256, 288, 1].map((id) => itemName(names, id))).toEqual(["Potion", "Buster Sword", "Bronze Bangle", "Power Wrist", undefined]);
});

test("tells stealing, sure drops and possible drops apart, each thing once", () => {
  const type: EnemyType = { type: 0, level: 1, elements: [], loot: [[160, 0], [136, 0], [63, 128], [8, 256]], morph: 288 }; // prettier-ignore
  expect(lootOf(type, names)).toEqual({ steal: ["Potion"], always: ["Buster Sword"], drop: ["Bronze Bangle"], morph: "Power Wrist" });
  expect(lootOf(type, undefined)).toEqual({ steal: [], always: [], drop: [], morph: undefined });
});

/** A picture of 4x2: white all round the left half, blue in the middle of nothing. */
function tex(pixels: number[], width: number): Bytes {
  const b = new Uint8Array(236 + 4 * 3 + pixels.length);
  const v = new DataView(b.buffer);
  for (const [at, n] of [[0x3c, width], [0x40, pixels.length / width], [0x58, 3], [0x68, 1]] as const) v.setUint32(at, n, true); // prettier-ignore
  b.set([0, 0, 0, 255, 255, 255, 255, 255, 200, 30, 10, 255], 236); // black, white, blue (blue, green, red, alpha)
  b.set(pixels, 236 + 12);
  return new Bytes(b);
}

test("finds a face in the archive and cuts it out along the white at the edge", () => {
  // 1 white, 2 blue; the white in the middle belongs to the face
  const picture = tex([1, 1, 1, 1, 1, 1, 2, 2, 2, 1, 1, 2, 1, 2, 1, 1, 2, 2, 2, 1, 1, 1, 1, 1, 1], 5);
  const head = 16 + 27;
  const archive = new Bytes(
    Uint8Array.from([...Array(12).fill(0), ...u32(1), ...[..."Cloud.TEX"].map((c) => c.charCodeAt(0)), ...Array(11).fill(0), ...u32(head), 0, 0, 0,
      ...Array(20).fill(0), ...u32(picture.length), ...picture.raw]), // prettier-ignore
  );
  expect(fromLgp(archive, "tifa.tex")).toBeUndefined();
  const read = readTex(fromLgp(archive, "cloud.tex")!);
  expect([...read.pixels.subarray(6 * 4, 7 * 4)]).toEqual([10, 30, 200, 255]);
  const alpha = cutOut(read, 5, 5).pixels.filter((_, i) => i % 4 === 3);
  expect([...alpha].map((a) => (a ? "#" : ".")).join("").match(/.{5}/g)).toEqual([".....", ".###.", ".###.", ".###.", "....."]); // prettier-ignore
});

test("things that nearly touch become one marker, and doors that do share the known name", () => {
  const thing = (x: number, model: number) => ({ kind: "item" as const, what: 0, at: [x, 0, 0] as const, taken: [], model, lines: [] });
  const field: Field = { id: 1, shown: [1, 2, 3] };
  const plan = {
    things: [thing(0, 1), thing(20, 2), thing(200, 3)],
    doors: [
      { to: 90, at: [0, 0, 0] as const },
      { to: 91, at: [10, 0, 0] as const },
    ],
    saves: [],
  };
  const markers = markersFor(plan, ([x, y]) => ({ x, y }), field, undefined, names, new Map([[91, "Old Mill"]]), true);
  expect(markers.map((m) => m.text)).toEqual(["2 things", "Potion", "Old Mill"]);
});
