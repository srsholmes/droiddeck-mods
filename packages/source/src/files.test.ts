import { expect, test } from "vitest";
import { NO_PARTS, readPart } from "./part.ts";
import { crc32, readVpkIndex, vpkFile } from "./vpk.ts";
import { decodeVtf } from "./vtf.ts";

const text = (s: string) => [...new TextEncoder().encode(s), 0];
const le = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => Math.floor(n / 256 ** i) % 256);

/** An index with one file in it: `archive`, its first bytes in the index, and what comes after the index. */
function vpk({ version = 1, archive = 3, offset = 153, length = 20, early = [] as number[], after = [] as number[] }) {
  const entry = [...text("Glock"), ...le(77, 4), ...le(early.length, 2), ...le(archive, 2), ...le(offset, 4), ...le(length, 4), 0xff, 0xff, ...early];
  const tree = [...text("vtf"), ...text("materials/hud"), ...entry, 0, 0, 0];
  const head = [...le(0x55aa1234, 4), ...le(version, 4), ...le(tree.length, 4), ...(version === 2 ? Array(16).fill(0) : [])];
  return { index: new Uint8Array([...head, ...tree, ...after]).buffer, end: head.length + tree.length };
}
const PATH = "materials/hud/glock.vtf";

test("finds a file in the index, by its lower case path", () => {
  for (const version of [1, 2]) {
    const { index } = vpk({ version });
    expect([...readVpkIndex(index, () => true)]).toEqual([[PATH, { archive: 3, offset: 153, length: 20, start: new Uint8Array(0), crc: 77 }]]);
    expect(readVpkIndex(index, () => false).size).toBe(0);
    expect(() => readVpkIndex(index.slice(0, 40), () => true)).toThrow();
  }
  expect(() => readVpkIndex(new ArrayBuffer(40), () => true)).toThrow("not a VPK");
  expect(() => readVpkIndex(vpk({ version: 7 }).index, () => true)).toThrow("version 7");
});

test("a file inside the index itself, and one whose first bytes are there", () => {
  const inside = vpk({ archive: 0x7fff, offset: 2, length: 3, after: [9, 9, 1, 2, 3] });
  const entry = readVpkIndex(inside.index, () => true).get(PATH)!;
  expect(entry).toMatchObject({ archive: "dir", offset: inside.end + 2, length: 3 });
  expect([...new Uint8Array(inside.index, entry.offset, entry.length)]).toEqual([1, 2, 3]);
  expect(vpkFile("bms/x", entry)).toBe("bms/x_dir.vpk");
  const early = readVpkIndex(vpk({ early: [5, 6] }).index, () => true).get(PATH)!;
  expect([...early.start]).toEqual([5, 6]);
  expect(vpkFile("bms/x", early)).toBe("bms/x_003.vpk");
});

test("takes the right bytes, whether the answer is the part or the whole archive", async () => {
  const archive = Uint8Array.from({ length: 5000 }, (_, i) => (i * 31) % 251);
  const answer = (b: Uint8Array<ArrayBuffer>) => (async () => new Response(b)) as unknown as typeof fetch;
  for (const start of [[], [7, 8, 9]]) {
    const want = new Uint8Array([...start, ...archive.slice(1200, 1900)]);
    const entry = { archive: 0, offset: 1200, length: 700, start: new Uint8Array(start), crc: crc32(want) };
    expect(new Uint8Array(await readPart("x", entry, answer(archive.slice(1200, 1900))))).toEqual(want);
    expect(new Uint8Array(await readPart("x", entry, answer(archive)))).toEqual(want);
    await expect(readPart("x", { ...entry, crc: 1 }, answer(archive))).rejects.toThrow("checksum");
    await expect(readPart("x", entry, answer(archive.slice(0, 900)))).rejects.toThrow("checksum");
    await expect(readPart("x", entry, answer(archive), 600)).rejects.toThrow("too large");
  }
});

test("takes the part from an answer that starts there and runs to the end of the archive, as on the Thor", async () => {
  const archive = Uint8Array.from({ length: 50_000 }, (_, i) => (i * 31 + (i >> 8)) % 251);
  const want = archive.slice(1200, 1900);
  let ranges = 0;
  const thor = (async (_url: string, init: RequestInit) => {
    const from = Number(/^bytes=(\d+)-/.exec(new Headers(init.headers).get("Range")!)![1]);
    ranges++;
    let at = from;
    const body = new ReadableStream<Uint8Array>({ pull: (c) => (at < archive.length ? c.enqueue(archive.slice(at, (at += 300))) : c.close()) });
    return new Response(body, { status: 200 });
  }) as unknown as typeof fetch;
  const entry = { archive: 0, offset: 1200, length: 700, start: new Uint8Array(0), crc: crc32(want) };
  expect(new Uint8Array(await readPart("x", entry, thor))).toEqual(want);
  const early = new Uint8Array([7, 8, 9]);
  const both = new Uint8Array([...early, ...want]);
  expect(new Uint8Array(await readPart("x", { ...entry, start: early, crc: crc32(both) }, thor))).toEqual(both);
  expect(ranges).toBe(2);
});

test("gives up early on a large archive that is only served whole", async () => {
  let sent = 0;
  const endless = (async () => new Response(new ReadableStream({ pull: (c) => (c.enqueue(new Uint8Array(1000)), void sent++) }))) as unknown as typeof fetch;
  const entry = { archive: 0, offset: 200_000_000, length: 2500, start: new Uint8Array(0), crc: 1 };
  await expect(readPart("x", entry, endless)).rejects.toThrow(NO_PARTS);
  expect(sent).toBeLessThan(10);
  // the part itself, but an old index
  await expect(readPart("x", entry, (async () => new Response(new Uint8Array(2500))) as unknown as typeof fetch)).rejects.toThrow("checksum");
});

test("a file that is whole in the index is not fetched", async () => {
  const start = new Uint8Array([1, 2, 3]);
  const never = (() => Promise.reject(new Error("fetched"))) as unknown as typeof fetch;
  expect(new Uint8Array(await readPart("x", { archive: 0, offset: 0, length: 0, start, crc: crc32(start) }, never))).toEqual(start);
});

function vtf(format: number, data: number[], size = 4) {
  const head = new Uint8Array(64);
  head.set([0x56, 0x54, 0x46, 0]);
  head.set([size, 0, size, 0], 16);
  head.set(le(format, 4), 52);
  return new Uint8Array([...head, ...data]).buffer;
}

test("decodes DXT1, DXT3 and DXT5", () => {
  const colour = [...le(0xf800, 2), ...le(0x001f, 2), 0b11100100, 0, 0, 0];
  const one = decodeVtf(vtf(13, colour));
  expect([one.width, one.height]).toEqual([4, 4]);
  expect([...one.rgba.slice(0, 16)]).toEqual([255, 0, 0, 255, 0, 0, 255, 255, 170, 0, 85, 255, 85, 0, 170, 255]);
  const three = decodeVtf(vtf(14, [0xf0, 0, 0, 0, 0, 0, 0, 0, ...colour]));
  expect([three.rgba[3], three.rgba[7]]).toEqual([0, 255]);
  const five = decodeVtf(vtf(15, [200, 100, 0b001000, 0, 0, 0, 0, 0, ...colour]));
  expect([five.rgba[3], five.rgba[7]]).toEqual([200, 100]);
});

test("decodes the plain formats from the end of the file, where the largest picture is", () => {
  const point = { 0: [10, 20, 30, 40], 2: [10, 20, 30], 3: [30, 20, 10], 12: [30, 20, 10, 40], 16: [30, 20, 10, 99] };
  for (const [format, bytes] of Object.entries(point)) {
    const { rgba } = decodeVtf(vtf(Number(format), [1, 1, 1, 1, ...bytes], 1));
    expect([...rgba]).toEqual([10, 20, 30, format === "0" || format === "12" ? 40 : 255]);
  }
});

test("refuses what it cannot draw", () => {
  expect(() => decodeVtf(vtf(24, Array(200).fill(0)))).toThrow("format 24");
  expect(() => decodeVtf(vtf(13, []))).toThrow("cut off");
  expect(() => decodeVtf(vtf(13, [], 4096))).toThrow("size");
  expect(() => decodeVtf(new ArrayBuffer(80))).toThrow("not a VTF");
});
