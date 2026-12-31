/**
 * The game's HUD drawings are distance fields: alpha says how far a point is from a line, not how solid it is, and the
 * game's shader finds the edge ($edgesoftnessstart .5, $edgesoftnessend .35 in their .vmt files). This does the same.
 * Changes `alpha` (every fourth byte of RGBA) in place and returns the box that holds the drawing, or undefined when empty.
 */
export function findEdges(rgba: Uint8ClampedArray, width: number, from = 0.35, to = 0.5): { x: number; y: number; width: number; height: number } | undefined {
  let [left, top, right, bottom] = [width, Infinity, -1, -1];
  const solid = Uint8ClampedArray.from({ length: 256 }, (_, a) => {
    const t = Math.min(1, Math.max(0, (a / 255 - from) / (to - from)));
    return t * t * (3 - 2 * t) * 255;
  });
  for (let i = 3, n = 0; i < rgba.length; i += 4, n++) {
    const a = solid[rgba[i]!]!;
    rgba[i] = a;
    if (!a) continue;
    const x = n % width;
    const y = (n - x) / width;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  return right < 0 ? undefined : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}
