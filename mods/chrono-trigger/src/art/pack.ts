/**
 * Reads a cache file CTDS.exe filled from the player's resources.bin.
 * "DDCTPACK", u32 version, u32 file size, u32 entries, then for each entry u8 key length, key, u32 size; then the pieces,
 * each gzipped as the game has it. The first 8 bytes are written last, so a half-written file is never taken for whole.
 */
export type Pack = Map<string, () => Promise<Uint8Array>>;

export function readPack(file: ArrayBuffer): Pack {
  const view = new DataView(file);
  const bytes = new Uint8Array(file);
  const text = (at: number, n: number) => String.fromCharCode(...bytes.subarray(at, at + n));
  if (file.byteLength < 20 || text(0, 8) !== "DDCTPACK") throw new Error("not filled yet");
  if (view.getUint32(8, true) !== 1 || view.getUint32(12, true) !== file.byteLength) throw new Error("not whole");
  const heads: [string, number][] = [];
  let at = 20;
  for (let i = view.getUint32(16, true); i > 0; i--) {
    const n = bytes[at]!;
    heads.push([text(at + 1, n), view.getUint32(at + 1 + n, true)]);
    at += 5 + n;
  }
  const pack: Pack = new Map();
  for (const [key, size] of heads) {
    const piece = bytes.subarray(at, at + size);
    pack.set(key, () => gunzip(piece));
    at += size;
  }
  if (at !== file.byteLength) throw new Error("not whole");
  return pack;
}

async function gunzip(piece: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([piece as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
