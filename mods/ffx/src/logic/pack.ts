/** Reads a cache file FFXDS.exe filled (layout: game-src/art.c). Each piece is unpacked when asked for. */
export function readPack(buffer: ArrayBuffer): Map<string, () => Promise<Uint8Array>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < 20 || new TextDecoder().decode(bytes.subarray(0, 8)) !== "DDFFXART" || view.getUint32(12, true) !== bytes.length)
    throw new Error("the cache file is not complete");
  const pieces: { key: string; size: number; stored: number[] }[] = [];
  let at = 20;
  for (let n = view.getUint32(16, true); n > 0; n--) {
    const length = bytes[at++]!;
    const key = new TextDecoder().decode(bytes.subarray(at, (at += length)));
    const size = view.getUint32(at, true);
    const blocks = view.getUint32(at + 4, true);
    at += 8;
    const stored = Array.from({ length: blocks }, (_, i) => view.getUint16(at + 2 * i, true) || BLOCK);
    at += 2 * blocks;
    pieces.push({ key, size, stored });
  }
  const pack = new Map<string, () => Promise<Uint8Array>>();
  for (const { key, size, stored } of pieces) {
    const start = at;
    pack.set(key, () => unpack(bytes, start, size, stored));
    at += stored.reduce((sum, n) => sum + n, 0);
  }
  return pack;
}

const BLOCK = 65536;

async function unpack(bytes: Uint8Array, start: number, size: number, stored: number[]): Promise<Uint8Array> {
  const out = new Uint8Array(size);
  let from = start;
  await Promise.all(
    stored.map(async (length, i) => {
      const block = bytes.slice(from, (from += length));
      const whole = Math.min(BLOCK, size - i * BLOCK);
      out.set(length < whole ? await inflate(block) : block, i * BLOCK);
    }),
  );
  return out;
}

async function inflate(block: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([block]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
}
