import { gzipSync } from "node:zlib";

function mask(data: Buffer, offset: number): Buffer {
  let s = (0x19000000 + offset) >>> 0;
  return Buffer.from(data.map((b) => ((s = (Math.imul(s, 0x41c64e6d) + 12345) >>> 0), b ^ (s >>> 24))));
}
const block = (data: Buffer) => {
  const n = Buffer.alloc(4);
  n.writeUInt32BE(data.length);
  return Buffer.concat([n, gzipSync(data)]);
};

/** A small archive in the layout arc.c reads. */
export function archive(files: Record<string, Buffer>): Buffer {
  const names = Object.keys(files);
  const pieces: Buffer[] = [];
  const list = Buffer.alloc(4 + 12 * names.length);
  list.writeUInt32LE(names.length);
  let at = 16;
  let name = list.length;
  names.forEach((k, i) => {
    const b = block(files[k]!);
    list.writeUInt32LE(name, 4 + 12 * i);
    list.writeUInt32LE(at, 8 + 12 * i);
    list.writeUInt32LE(b.length, 12 + 12 * i);
    pieces.push(mask(b, at));
    at += b.length;
    name += k.length + 1;
  });
  const dir = block(Buffer.concat([list, Buffer.from(names.map((s) => `${s}\0`).join(""))]));
  const head = Buffer.alloc(16);
  head.write("ARC1");
  head.writeUInt32LE(at + dir.length, 4);
  head.writeUInt32LE(at, 8);
  head.writeUInt32LE(dir.length, 12);
  return Buffer.concat([mask(head, 0), ...pieces, mask(dir, at)]);
}
