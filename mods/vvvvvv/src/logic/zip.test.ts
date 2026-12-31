import { deflateRawSync } from "node:zlib";
import { expect, test } from "vitest";
import { takeFiles } from "./zip.ts";

function entry(name: string, body: Uint8Array, { method = 0, flags = 0 } = {}): Buffer {
  const head = Buffer.alloc(30);
  head.writeUInt32LE(0x04034b50, 0);
  head.writeUInt16LE(flags, 6);
  head.writeUInt16LE(method, 8);
  head.writeUInt32LE(body.length, 18);
  head.writeUInt16LE(name.length, 26);
  head.writeUInt16LE(3, 28);
  return Buffer.concat([head, Buffer.from(name), Buffer.from("xyz"), body]);
}
const END = Buffer.from("PK\x01\x02 the list of files and so on, long enough to be read as a header");
/** Hands the bytes over in small pieces and counts them. */
function pieces(bytes: Buffer, size = 7) {
  const state = { given: 0 };
  return Object.assign(async () => (state.given < bytes.length ? bytes.subarray(state.given, (state.given += size)) : undefined), { state });
}
const a = Buffer.from("first");
const b = deflateRawSync(Buffer.from("second ".repeat(20)));
const zip = Buffer.concat([entry("a.png", a), entry("dir/", Buffer.alloc(0)), entry("b.png", b, { method: 8 }), entry("music", Buffer.alloc(5000)), END]);

test("finds files whatever the pieces are, and stops after the last one", async () => {
  for (const size of [1, 7, 40, 10_000]) {
    const next = pieces(zip, size);
    const found = await takeFiles(next, ["b.png", "a.png"]);
    expect(Buffer.from(found.get("a.png")!.bytes)).toEqual(a);
    expect(found.get("b.png")!.method).toBe(8);
    expect(Buffer.from(found.get("b.png")!.bytes)).toEqual(b);
    if (size < 100) expect(next.state.given).toBeLessThan(400);
  }
});
test("a missing file is missing; the end of the archive ends the search", async () => {
  expect([...(await takeFiles(pieces(zip), ["a.png", "c.png"])).keys()]).toEqual(["a.png"]);
  expect((await takeFiles(pieces(zip.subarray(0, 20)), ["a.png"])).size).toBe(0);
  expect((await takeFiles(pieces(zip.subarray(0, 40)), ["a.png"])).size).toBe(0);
  expect((await takeFiles(pieces(Buffer.from("not a zip at all, but long enough for one")), ["a.png"])).size).toBe(0);
});
test("sizes that only follow the file cannot be read", async () => {
  await expect(takeFiles(pieces(entry("a.png", a, { flags: 8 })), ["a.png"])).rejects.toThrow("data.zip");
});
