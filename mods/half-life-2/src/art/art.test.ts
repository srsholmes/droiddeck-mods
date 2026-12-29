import { expect, test } from "vitest";
import { readPart } from "./part.ts";
import { chapterTitles } from "./titles.ts";
import { crc32, readVpkIndex } from "./vpk.ts";
import { decodeVtf } from "./vtf.ts";

const text = (s: string) => [...new TextEncoder().encode(s), 0];
const le = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => Math.floor(n / 256 ** i) % 256);

function vpk(entries: number[]): ArrayBuffer {
  const tree = [...text("vtf"), ...text("materials/console"), ...entries, 0, 0, 0];
  return new Uint8Array([...le(0x55aa1234, 4), ...le(1, 4), ...le(tree.length, 4), ...tree]).buffer;
}

test("finds a file in the index", () => {
  const index = vpk([...text("Background01"), ...le(77, 4), ...le(0, 2), ...le(0, 2), ...le(153, 4), ...le(20, 4), 0xff, 0xff]);
  expect([...readVpkIndex(index, () => true)]).toEqual([["materials/console/background01.vtf", { archive: 0, offset: 153, length: 20, crc: 77 }]]);
  expect(readVpkIndex(index, () => false).size).toBe(0);
  expect(() => readVpkIndex(index.slice(0, 30), () => true)).toThrow();
  expect(() => readVpkIndex(new ArrayBuffer(40), () => true)).toThrow("not a VPK");
});

test("takes the right bytes, whether the answer is the part or the whole archive", async () => {
  const archive = Uint8Array.from({ length: 5000 }, (_, i) => (i * 31) % 251);
  const want = archive.slice(1200, 1900);
  const entry = { archive: 0, offset: 1200, length: 700, crc: crc32(want) };
  const answer = (b: Uint8Array<ArrayBuffer>) => (async () => new Response(b)) as unknown as typeof fetch;
  expect(new Uint8Array(await readPart("x", entry, answer(want)))).toEqual(want);
  expect(new Uint8Array(await readPart("x", entry, answer(archive)))).toEqual(want);
  await expect(readPart("x", { ...entry, crc: 1 }, answer(archive))).rejects.toThrow("checksum");
  await expect(readPart("x", entry, answer(archive.slice(0, 900)))).rejects.toThrow("checksum");
});

test("decodes DXT1 and DXT5", () => {
  const vtf = (format: number, block: number[]) => {
    const head = new Uint8Array(64);
    head.set([0x56, 0x54, 0x46, 0]);
    head.set([4, 0, 4, 0], 16);
    head.set(le(format, 4), 52);
    return new Uint8Array([...head, ...block]).buffer;
  };
  const colour = [...le(0xf800, 2), ...le(0x001f, 2), 0b11100100, 0, 0, 0];
  const one = decodeVtf(vtf(13, colour));
  expect([one.width, one.height]).toEqual([4, 4]);
  expect([...one.rgba.slice(0, 16)]).toEqual([255, 0, 0, 255, 0, 0, 255, 255, 170, 0, 85, 255, 85, 0, 170, 255]);
  const five = decodeVtf(vtf(15, [200, 100, 0b001000, 0, 0, 0, 0, 0, ...colour]));
  expect([five.rgba[3], five.rgba[7]]).toEqual([200, 100]);
  expect(() => decodeVtf(vtf(0, colour))).toThrow("format");
  expect(() => decodeVtf(vtf(13, []))).toThrow("cut off");
});

test("reads chapter names", () => {
  const file = '"HL2_Chapter4_Title"\t\t"QUIET PLACE"\r\n"HL2_Chapter9a_Title" "\\"DON\'T GO\\""\r\n"HL2_Other" "X"';
  expect(chapterTitles(file)).toEqual({ "4": "Quiet Place", "9a": "Don't Go" });
});
