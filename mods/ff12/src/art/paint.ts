import type { Grid } from "../logic/map.ts";
import { TILE, type Pixels, type Sheet } from "./region.ts";

/** How much of each quarter of a tile shows: explored ground whole, the corners beside it half, so that it fades out. After Cybranfox's Regions.fogAlpha (MIT). */
export function fog(explored: Grid, rest = 0): { width: number; height: number; alpha: Uint8ClampedArray } {
  const [rows, columns] = [explored.length, explored[0]?.length ?? 0];
  const on = (x: number, y: number) => explored[y]?.[x] === true;
  const width = 2 * columns;
  const alpha = new Uint8ClampedArray(width * 2 * rows);
  for (let y = 0; y < 2 * rows; y++)
    for (let x = 0; x < width; x++) {
      const [tx, ty] = [x >> 1, y >> 1];
      const [sx, sy] = [x & 1 ? 1 : -1, y & 1 ? 1 : -1];
      alpha[y * width + x] = Math.max(on(tx, ty) ? 255 : on(tx + sx, ty) || on(tx, ty + sy) || on(tx + sx, ty + sy) ? 120 : 0, rest);
    }
  return { width, height: 2 * rows, alpha };
}

type Colour = readonly [number, number, number];
/** Thin wash and thick line, for the area you are in and for the ones beside it. */
const HERE: readonly [Colour, Colour] = [[158, 92, 40], [44, 20, 8]]; // prettier-ignore
const BESIDE: readonly [Colour, Colour] = [[150, 116, 74], [96, 66, 38]]; // prettier-ignore

/** The game's sheet as ink that lies on the parchment in the light from the upper left. Coverage in, picture out. */
export function inkPixels({ width, height, ink }: Pick<Sheet, "width" | "height" | "ink">, here: boolean): Pixels {
  const [thin, thick] = here ? HERE : BESIDE;
  const rgba = new Uint8ClampedArray(4 * width * height);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : ink[y * width + x]!);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const cover = Math.min(1, ink[i]! / 128);
      const slope = at(x - 1, y - 1) - at(x + 1, y + 1);
      if (cover === 0 && slope <= 0) continue;
      const deep = cover * cover;
      const light = cover === 0 ? 0 : -0.42 * slope;
      rgba[4 * i] = thin[0] + (thick[0] - thin[0]) * deep + light;
      rgba[4 * i + 1] = thin[1] + (thick[1] - thin[1]) * deep + light;
      rgba[4 * i + 2] = thin[2] + (thick[2] - thin[2]) * deep + 0.8 * light;
      // beside a line, away from the light, its shadow falls on the paper
      rgba[4 * i + 3] = cover === 0 ? Math.min(70, 0.6 * slope) : 255 * Math.min(1, 0.12 + 0.95 * cover);
    }
  return { width, height, rgba };
}

type Ink = OffscreenCanvas;
/** Finished ink of a sheet, for the area you are in and for a neighbour. It goes when the region does. */
const finished = new WeakMap<Uint8Array, { here?: Ink; beside?: Ink }>();
function inkOf(sheet: Sheet, here: boolean): Ink {
  const both = finished.get(sheet.ink) ?? {};
  finished.set(sheet.ink, both);
  const key = here ? "here" : "beside";
  let ink = both[key];
  if (!ink) {
    ink = new OffscreenCanvas(sheet.width, sheet.height);
    ink.getContext("2d")!.putImageData(new ImageData(inkPixels(sheet, here).rgba, sheet.width, sheet.height), 0, 0);
    both[key] = ink;
  }
  return ink;
}
/** Whether drawing it is quick, because its ink is finished. */
export const isInked = (sheet: Sheet, here: boolean): boolean => finished.get(sheet.ink)?.[here ? "here" : "beside"] !== undefined;

/** Draws a sheet into its canvas, `rest` (0 to 255) being how much of the unexplored ground shows. */
export function paintSheet(canvas: HTMLCanvasElement, sheet: Sheet, explored: Grid, here: boolean, rest: number): void {
  [canvas.width, canvas.height] = [sheet.width, sheet.height];
  const g = canvas.getContext("2d");
  if (!g) return;
  g.drawImage(inkOf(sheet, here), 0, 0);
  const f = fog(explored, rest);
  const small = new OffscreenCanvas(f.width, f.height);
  const mask = new ImageData(f.width, f.height);
  f.alpha.forEach((a, i) => (mask.data[4 * i + 3] = a));
  small.getContext("2d")!.putImageData(mask, 0, 0);
  g.globalCompositeOperation = "destination-in";
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(small, 0, 0, f.width, f.height, 0, 0, (f.width * TILE) / 2, (f.height * TILE) / 2);
}

const later: (() => void)[] = [];
/** One piece of work a frame, so that a region with many areas does not stop the page. */
export function soon(work: () => void): () => void {
  if (!later.length) requestAnimationFrame(next);
  later.push(work);
  return () => {
    const i = later.indexOf(work);
    if (i >= 0) later[i] = () => {};
  };
}
function next() {
  later[0]?.();
  later.shift();
  if (later.length) requestAnimationFrame(next);
}

export async function pictureUrl({ width, height, rgba }: Pixels): Promise<string> {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  canvas.getContext("2d")!.putImageData(new ImageData(rgba, width, height), 0, 0);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r));
  if (!blob) throw new Error("no picture came out");
  return URL.createObjectURL(blob);
}
