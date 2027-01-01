import type { MapFile } from "../files.ts";
import { distance, type Spot } from "./geo.ts";

/** What the three games' maps call the ground of a building. */
const HOUSE = "MI_White_01";
/** Metres between two looks at the ground. */
const LOOK = 3;
type Triangle = [number, number, number, number, number, number];

/** Whether a building stands between two places, by the game's own map. One that the second place is in is not between them. */
export function houseBetween({ colours, pieces }: MapFile, from: Spot, to: Spot): boolean {
  // the map counts in decimetres
  const [x0, y0, x1, y1] = [to.x * 10, to.y * 10, from.x * 10, from.y * 10];
  const [left, right, low, high] = [Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)];
  const houses: Triangle[] = [];
  for (const { points: p, runs, box } of pieces) {
    if (box[0] > right || box[2] < left || box[1] > high || box[3] < low) continue;
    for (const { colour, corners: c } of runs) {
      if (colours[colour]?.name !== HOUSE) continue;
      for (let i = 0; i < c.length; i += 3) {
        const [a, b, d] = [c[i]! * 2, c[i + 1]! * 2, c[i + 2]! * 2];
        const [ax, ay, bx, by, dx, dy] = [p[a]!, p[a + 1]!, p[b]!, p[b + 1]!, p[d]!, p[d + 1]!];
        if (Math.min(ax, bx, dx) > right || Math.max(ax, bx, dx) < left || Math.min(ay, by, dy) > high || Math.max(ay, by, dy) < low) continue;
        if ((bx - ax) * (dy - ay) !== (dx - ax) * (by - ay)) houses.push([ax, ay, bx, by, dx, dy]); // some are no more than a line
      }
    }
  }
  const looks = Math.max(1, Math.ceil(distance(from, to) / LOOK));
  let outside = false;
  for (let i = 0; i <= looks; i++) {
    const [x, y] = [x0 + ((x1 - x0) * i) / looks, y0 + ((y1 - y0) * i) / looks];
    const house = houses.some((t) => holds(t, x, y));
    if (house && outside) return true;
    outside ||= !house;
  }
  return false;
}

function holds([ax, ay, bx, by, dx, dy]: Triangle, x: number, y: number): boolean {
  const s = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  const t = (dx - bx) * (y - by) - (dy - by) * (x - bx);
  const u = (ax - dx) * (y - dy) - (ay - dy) * (x - dx);
  return (s >= 0 && t >= 0 && u >= 0) || (s <= 0 && t <= 0 && u <= 0);
}
