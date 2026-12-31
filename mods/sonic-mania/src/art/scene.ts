import type { Sheet } from "./gif.ts";
import { Reader } from "./reader.ts";

/** One layer of the ground: tiles of 16 x 16. A tile is its number, 0x400 flipped sideways, 0x800 upside down; 0xffff is empty. */
export interface Layer {
  width: number;
  height: number;
  tiles: Uint16Array;
}
export const EMPTY = 0xffff;

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The layers the player walks on, back to front. The sky and hills behind them scroll at their own speed and are left out. */
export async function readGround(data: Uint8Array): Promise<Layer[]> {
  const r = new Reader(data);
  r.expect("SCN\0");
  r.bytes(16);
  r.bytes(r.u8() + 1);
  const found: Layer[] = [];
  for (let n = r.u8(); n; n--) {
    r.u8();
    const name = r.text();
    r.bytes(2);
    const [width, height] = [r.u16(), r.u16()];
    r.bytes(4);
    r.bytes(6 * r.u16());
    r.bytes(r.u32());
    const packed = r.bytes(r.u32()).subarray(4);
    if (!name.startsWith("FG")) continue;
    const plain = await inflate(packed);
    if (plain.length < 2 * width * height) throw new Error("a layer ends too early");
    const tiles = new Uint16Array(width * height);
    for (let i = 0; i < tiles.length; i++) tiles[i] = plain[2 * i]! | (plain[2 * i + 1]! << 8);
    found.push({ width, height, tiles });
  }
  if (!found.length) throw new Error("the act has no ground");
  return found;
}

/** The first of the eight palettes in a GameConfig or StageConfig: colours by row of 16. */
function readRows(data: Uint8Array, game: boolean): Map<number, Uint8Array> {
  const r = new Reader(data);
  r.expect("CFG\0");
  if (game) [r.text(), r.text(), r.text(), r.bytes(3)];
  else r.u8();
  for (let n = r.u8(); n; n--) r.text();
  const mask = r.u16();
  const rows = new Map<number, Uint8Array>();
  for (let row = 0; row < 16; row++) if ((mask >> row) & 1) rows.set(row, r.bytes(48));
  return rows;
}

/**
 * The act's colours: those of the tile picture, then what the game and the stage set. Encore Mode brings its own for the
 * lower half, which is the stage's.
 */
export function actPalette(tiles: Sheet, game: Uint8Array, stage: Uint8Array, encore?: Uint8Array): Uint8Array {
  const palette = tiles.palette.slice();
  for (const rows of [readRows(game, true), readRows(stage, false)]) for (const [row, colours] of rows) palette.set(colours, 48 * row);
  if (encore && encore.length >= 768) palette.set(encore.subarray(384, 768), 384);
  return palette;
}
