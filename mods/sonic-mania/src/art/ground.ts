import { part, type Parts } from "./bundle.ts";
import { readGif } from "./gif.ts";
import { actPalette, EMPTY, readGround, type Layer } from "./scene.ts";

/** Everything needed to draw any piece of an act. */
export interface Ground {
  /** In pixels of the game. */
  width: number;
  height: number;
  layers: readonly Layer[];
  /** All tiles below each other, 16 wide, in colours; 0 is see-through. */
  tiles: Uint32Array;
}
const SIDE = 16;

export async function readAct(parts: Parts): Promise<Ground> {
  const sheet = readGif(part(parts, "tiles.gif"));
  if (sheet.width !== SIDE || sheet.height % SIDE) throw new Error("tiles of another kind");
  const palette = actPalette(sheet, part(parts, "game.bin"), part(parts, "stage.bin"), parts.get("encore.act"));
  const colours = Uint32Array.from({ length: 256 }, (_, i) =>
    i ? (0xff000000 | (palette[3 * i + 2]! << 16) | (palette[3 * i + 1]! << 8) | palette[3 * i]!) >>> 0 : 0,
  );
  const all = await readGround(part(parts, "scene.bin"));
  const [width, height] = [Math.max(...all.map((l) => l.width)), Math.max(...all.map((l) => l.height))];
  if (!(width > 0 && height > 0)) throw new Error("an act without ground");
  return { width: width * SIDE, height: height * SIDE, layers: all, tiles: Uint32Array.from(sheet.pixels, (p) => colours[p]!) };
}

/** Lays the tiles of one place over each other into 16 x 16 points of `out`, whose rows are `stride` long. */
function drawPlace(g: Ground, column: number, row: number, out: Uint32Array, at: number, stride: number) {
  for (const { width, height, tiles } of g.layers) {
    const tile = column < width && row < height ? tiles[row * width + column]! : EMPTY;
    if (tile === EMPTY) continue;
    const from = (tile & 0x3ff) * SIDE * SIDE;
    const [sideways, over] = [tile & 0x400 ? SIDE - 1 : 0, tile & 0x800 ? SIDE - 1 : 0];
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++) {
        const colour = g.tiles[from + (y ^ over) * SIDE + (x ^ sideways)];
        if (colour) out[at + y * stride + x] = colour;
      }
  }
}

/** Points of the screen along the side of a block. */
export const BLOCK = 256;
/**
 * A square of the act, BLOCK points wide. `per` is how many pixels of the game go into one point each way: 1, 2 or 4; more
 * than one are averaged, so nothing flickers when the map moves.
 */
export function drawBlock(g: Ground, column: number, row: number, per: 1 | 2 | 4): Uint8ClampedArray<ArrayBuffer> {
  const side = BLOCK * per;
  const whole = new Uint32Array(side * side);
  const across = side / SIDE;
  for (let y = 0; y < across; y++) for (let x = 0; x < across; x++) drawPlace(g, column * across + x, row * across + y, whole, (y * side + x) * SIDE, side);
  return per === 1 ? new Uint8ClampedArray(whole.buffer) : average(whole, side, side, per);
}

/** The whole act, 2 points for each tile. Every tile is made small once, so that a large act takes a tenth of a second and not many. */
export function drawWhole(g: Ground): { width: number; height: number; rgba: Uint8ClampedArray<ArrayBuffer> } {
  const small = average(g.tiles, SIDE, g.tiles.length / SIDE, SIDE / 2);
  const [columns, rows] = [g.width / SIDE, g.height / SIDE];
  const rgba = new Uint8ClampedArray(columns * rows * 16);
  for (const { width, height, tiles } of g.layers)
    for (let row = 0; row < height; row++)
      for (let column = 0; column < width; column++) {
        const tile = tiles[row * width + column]!;
        if (tile === EMPTY) continue;
        for (let part = 0; part < 4; part++) {
          const [x, y] = [part & 1, part >> 1];
          const from = 4 * ((tile & 0x3ff) * 4 + (tile & 0x800 ? 1 - y : y) * 2 + (tile & 0x400 ? 1 - x : x));
          lay(small, from, rgba, 4 * ((row * 2 + y) * columns * 2 + column * 2 + x));
        }
      }
  return { width: columns * 2, height: rows * 2, rgba };
}

/** One point over another, both perhaps half see-through. */
function lay(from: Uint8ClampedArray, i: number, to: Uint8ClampedArray, j: number) {
  const over = from[i + 3]!;
  if (!over) return;
  const under = (to[j + 3]! * (255 - over)) / 255;
  const all = over + under;
  for (let c = 0; c < 3; c++) to[j + c] = (from[i + c]! * over + to[j + c]! * under) / all;
  to[j + 3] = all;
}

/** Squares of `per` x `per` become one point. See-through points count for how much covers it, not for the colour. */
function average(from: Uint32Array, width: number, height: number, per: number): Uint8ClampedArray<ArrayBuffer> {
  const [w, h] = [width / per, height / per];
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let [red, green, blue, n] = [0, 0, 0, 0];
      for (let dy = 0; dy < per; dy++)
        for (let dx = 0; dx < per; dx++) {
          const c = from[(y * per + dy) * width + x * per + dx]!;
          if (!c) continue;
          red += c & 255;
          green += (c >> 8) & 255;
          blue += (c >> 16) & 255;
          n++;
        }
      if (n) out.set([red / n, green / n, blue / n, (255 * n) / (per * per)], 4 * (y * w + x));
    }
  return out;
}
