import { deflateSync } from "node:zlib";
import { expect, test } from "vitest";
import { readBlocks } from "./blocks.ts";

/** A cache file as game-link/vbf/vbf.c writes it, with one piece "a". */
function file(size: number, blocks: Uint8Array[], change: (b: Buffer) => void = () => {}): ArrayBuffer {
  const head = Buffer.alloc(24 + 2 + 8 + 2 * blocks.length);
  head.write("DDBLOCKS");
  head.writeUInt32LE(1, 8);
  head.writeUInt32LE(head.length + blocks.reduce((n, b) => n + b.length, 0), 12);
  head.writeUInt32LE(1, 20);
  head.writeUInt8(1, 24);
  head.write("a", 25);
  head.writeUInt32LE(size, 26);
  head.writeUInt32LE(blocks.length, 30);
  blocks.forEach((b, i) => head.writeUInt16LE(b.length & 0xffff, 34 + 2 * i));
  const all = Buffer.concat([head, ...blocks]);
  change(all);
  return Uint8Array.from(all).buffer;
}
const plain = Uint8Array.from({ length: 65536 + 100 }, (_, i) => (i * 31) >> 3);

test("packed and whole blocks, a full one being written as length 0", async () => {
  const [first, last] = [plain.subarray(0, 65536), plain.subarray(65536)];
  for (const blocks of [
    [first, last],
    [deflateSync(first), last],
  ])
    expect(Buffer.from(await readBlocks(file(plain.length, blocks)).get("a")!()).equals(Buffer.from(plain))).toBe(true);
});
test("a file that is cut off, or isn't one, or counts wrongly", () => {
  expect(() => readBlocks(new ArrayBuffer(0))).toThrow("not complete");
  expect(() => readBlocks(file(3, [plain.subarray(0, 3)], (b) => b.write("X")))).toThrow("not complete");
  expect(() => readBlocks(file(3, [plain.subarray(0, 3)]).slice(0, -1))).toThrow("not complete");
  expect(() => readBlocks(file(70000, [plain.subarray(0, 3)]))).toThrow("no sense");
});
test("a block that unpacks to another size", async () => {
  await expect(readBlocks(file(50, [deflateSync(new Uint8Array(40))])).get("a")!()).rejects.toThrow("wrong size");
});
test("a packed block may be longer than what is in it", async () => {
  const noise = Uint8Array.from({ length: 40 }, (_, i) => (i * 197 + 13) & 255);
  const packed = deflateSync(noise);
  expect(packed.length).toBeGreaterThan(noise.length);
  expect([...(await readBlocks(file(40, [packed])).get("a")!())]).toEqual([...noise]);
});
