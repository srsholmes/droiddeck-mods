import type { Picture } from "./archive.ts";

/** The menu's faces stand on white in a 84x96 corner of their picture. Cuts them out along the white that touches the edge. */
export function cutOut(p: Picture, width = 84, height = 96): Picture {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) pixels.set(p.pixels.subarray(y * p.width * 4, (y * p.width + width) * 4), y * width * 4);
  const white = (i: number) => pixels[i * 4 + 3]! > 0 && Math.min(pixels[i * 4]!, pixels[i * 4 + 1]!, pixels[i * 4 + 2]!) > 232;
  const todo: number[] = [];
  const seen = new Uint8Array(width * height);
  const look = (x: number, y: number) => {
    const i = y * width + x;
    if (x < 0 || y < 0 || x >= width || y >= height || seen[i] || !white(i)) return;
    seen[i] = 1;
    todo.push(i);
  };
  for (let x = 0; x < width; x++) look(x, 0);
  for (let y = 0; y < height; y++) (look(0, y), look(width - 1, y));
  while (todo.length) {
    const i = todo.pop()!;
    pixels[i * 4 + 3] = 0;
    const x = i % width;
    const y = (i - x) / width;
    look(x + 1, y);
    look(x - 1, y);
    look(x, y + 1);
    look(x, y - 1);
  }
  return { width, height, pixels };
}
