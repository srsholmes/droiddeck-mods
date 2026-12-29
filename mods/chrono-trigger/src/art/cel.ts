/**
 * The tile lists that put a monster together from its sheet (Game/chara/cell/c*.cel): byte 3 is the number of frames, they
 * start at byte 7, each with a part count and then 5 bytes a part: tile (2), x, y in half pixels of the sheet, mirroring.
 */
export interface Part {
  /** Where the 32x32 tile is in the sheet. */
  sx: number;
  sy: number;
  /** Where it goes. */
  x: number;
  y: number;
  flipX: boolean;
  flipY: boolean;
}
export const TILE = 32;

export function readFrames(b: Uint8Array): Part[][] {
  const frames: Part[][] = [];
  let p = 7;
  for (let i = 0; i < b[3]!; i++) {
    const parts: Part[] = [];
    for (let n = b[p++] ?? 0; n > 0; n--, p += 5) {
      if (p + 5 > b.length) return frames;
      const t = b[p]! | (b[p + 1]! << 8);
      const k = (t >> 4) * 4 + ((t & 15) >> 1);
      const signed = (v: number) => (v > 127 ? v - 256 : v) * 2;
      parts.push({
        sx: (k & 15) * TILE,
        sy: (k >> 4) * TILE,
        x: signed(b[p + 2]!),
        y: signed(b[p + 3]!),
        flipX: (b[p + 4]! & 1) > 0,
        flipY: (b[p + 4]! & 2) > 0,
      });
    }
    frames.push(parts);
  }
  return frames;
}

const ODD: Record<number, number> = { 125: 12, 126: 12, 127: 12, 259: 3 };
/** The frame that faces the player. */
export function frontFrame(monster: number, frames: Part[][]): Part[] | undefined {
  const first = frames[ODD[monster] ?? (frames.length >= 12 ? 4 : 0)];
  return first?.length ? first : frames.find((f) => f.length);
}
