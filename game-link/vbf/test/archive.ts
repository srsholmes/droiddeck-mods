import { deflateSync } from "node:zlib";

/** A small made-up archive in the layout vbf.c reads. */
export function archive(files: Record<string, Uint8Array>): Buffer {
  const names = Object.keys(files);
  const strings = Buffer.from(names.map((name) => `${name}\0`).join(""));
  const packed = names.map((name) => {
    const whole = files[name]!;
    return Array.from({ length: Math.ceil(whole.length / 65536) }, (_, i) => {
      const plain = whole.subarray(i * 65536, (i + 1) * 65536);
      const small = deflateSync(plain);
      return small.length < plain.length ? small : Buffer.from(plain); // as in the game: a block that does not shrink stays
    });
  });
  const blocks = packed.flat();
  const entries = 16 + 16 * names.length;
  const namesAt = entries + 32 * names.length;
  const blocksAt = namesAt + 4 + strings.length;
  const head = Buffer.alloc(blocksAt + 2 * blocks.length);
  head.write("SRYK");
  head.writeUInt32LE(head.length, 4);
  head.writeBigUInt64LE(BigInt(names.length), 8);
  head.writeUInt32LE(4 + strings.length, namesAt);
  strings.copy(head, namesAt + 4);
  blocks.forEach((block, i) => head.writeUInt16LE(block.length % 65536, blocksAt + 2 * i));
  let [block, offset, name] = [0, head.length, 0];
  names.forEach((key, i) => {
    const e = entries + 32 * i;
    head.writeUInt32LE(block, e);
    head.writeBigUInt64LE(BigInt(files[key]!.length), e + 8);
    head.writeBigUInt64LE(BigInt(offset), e + 16);
    head.writeBigUInt64LE(BigInt(name), e + 24);
    block += packed[i]!.length;
    offset += packed[i]!.reduce((sum, b) => sum + b.length, 0);
    name += key.length + 1;
  });
  return Buffer.concat([head, ...blocks]);
}
