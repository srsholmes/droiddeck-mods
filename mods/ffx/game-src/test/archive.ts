import { deflateSync } from "node:zlib";

/** A small archive in the layout art.c reads. */
export function archive(files: Record<string, Buffer>): Buffer {
  const names = Object.keys(files);
  const n = names.length;
  const strings = Buffer.from(names.map((s) => `${s}\0`).join(""));
  const blocks = names.map((k) =>
    Array.from({ length: Math.ceil(files[k]!.length / 65536) }, (_, i) => deflateSync(files[k]!.subarray(i * 65536, (i + 1) * 65536))),
  );
  const headLength = 16 + 48 * n + 4 + strings.length + 2 * blocks.flat().length;
  const head = Buffer.alloc(headLength);
  head.write("SRYK");
  head.writeUInt32LE(headLength, 4);
  head.writeBigUInt64LE(BigInt(n), 8);
  let block = 0;
  let offset = headLength;
  let name = 0;
  names.forEach((k, i) => {
    const e = 16 + 16 * n + 32 * i;
    head.writeUInt32LE(block, e);
    head.writeBigUInt64LE(BigInt(files[k]!.length), e + 8);
    head.writeBigUInt64LE(BigInt(offset), e + 16);
    head.writeBigUInt64LE(BigInt(name), e + 24);
    for (const b of blocks[i]!) {
      head.writeUInt16LE(b.length, headLength - 2 * blocks.flat().length + 2 * block++);
      offset += b.length;
    }
    name += k.length + 1;
  });
  head.writeUInt32LE(4 + strings.length, 16 + 48 * n);
  strings.copy(head, 16 + 48 * n + 4);
  return Buffer.concat([head, ...blocks.flat()]);
}
