/**
 * Reads a cache file that game-link/vbf/vbf.c filled (the layout is described there): pieces of the player's own archive,
 * still packed. A piece is unpacked when it is asked for. Throws for a file that is not complete.
 */
export function readBlocks(buffer: ArrayBuffer): Map<string, () => Promise<Uint8Array>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < HEAD || new TextDecoder().decode(bytes.subarray(0, 8)) !== "DDBLOCKS" || view.getUint32(12, true) !== bytes.length)
    throw new Error("the cache file is not complete");
  const pieces: { key: string; size: number; stored: number[] }[] = [];
  let at = HEAD;
  for (let n = view.getUint32(20, true); n > 0; n--) {
    const length = bytes[at++]!;
    const key = new TextDecoder().decode(bytes.subarray(at, (at += length)));
    const size = view.getUint32(at, true);
    const blocks = view.getUint32(at + 4, true);
    if (blocks !== Math.ceil(size / BLOCK)) throw new Error("the cache file makes no sense");
    at += 8;
    pieces.push({
      key,
      size,
      stored: Array.from({ length: blocks }, (_, i) => view.getUint16(at + 2 * i, true) || BLOCK),
    });
    at += 2 * blocks;
  }
  const found = new Map<string, () => Promise<Uint8Array>>();
  for (const { key, size, stored } of pieces) {
    const start = at;
    found.set(key, () => unpack(bytes, start, size, stored));
    at += stored.reduce((sum, n) => sum + n, 0);
  }
  return found;
}

const HEAD = 24;
const BLOCK = 65536;

async function unpack(bytes: Uint8Array, start: number, size: number, stored: number[]): Promise<Uint8Array> {
  const out = new Uint8Array(size);
  let from = start;
  await Promise.all(
    stored.map(async (length, i) => {
      const block = bytes.slice(from, (from += length));
      const whole = Math.min(BLOCK, size - i * BLOCK);
      const plain = length === whole ? block : await inflate(block);
      if (plain.length !== whole) throw new Error("a block has the wrong size");
      out.set(plain, i * BLOCK);
    }),
  );
  return out;
}

async function inflate(block: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([block]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
}
