export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What the outline of a drawing covers. Its lines are pairs of numbers, so the letters between them can be left out. */
export function boxOf(paths: readonly string[]): Box | undefined {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const d of paths) {
    const numbers = d.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g) ?? [];
    for (let i = 0; i + 1 < numbers.length; i += 2) {
      const [x, y] = [Number(numbers[i]), Number(numbers[i + 1])];
      [left, right] = [Math.min(left, x), Math.max(right, x)];
      [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
    }
  }
  return left > right ? undefined : { x: left, y: top, width: right - left, height: bottom - top };
}

export const middle = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** The part of the map to show. A single room does not fill the glass: it would look like a whole level. */
const LEAST = 130;

export function windowOf(rooms: readonly Box[], own: Box | undefined, near: boolean): Box | undefined {
  const all = around(rooms);
  if (!all) return undefined;
  if (!near || !own) return grown(all, LEAST);
  return grown(own, Math.max(LEAST, Math.min(300, Math.max(own.width, own.height) * 2.6)));
}

function around(boxes: readonly Box[]): Box | undefined {
  if (!boxes.length) return undefined;
  const [x, y] = [Math.min(...boxes.map((b) => b.x)), Math.min(...boxes.map((b) => b.y))];
  return { x, y, width: Math.max(...boxes.map((b) => b.x + b.width)) - x, height: Math.max(...boxes.map((b) => b.y + b.height)) - y };
}
function grown(b: Box, least: number): Box {
  const { x, y } = middle(b);
  const [width, height] = [Math.max(b.width, least) + 8, Math.max(b.height, least / 2) + 8];
  return { x: x - width / 2, y: y - height / 2, width, height };
}

/** For React, which wants the same object as long as nothing changed. */
export const sameMap = <K, V>(a: ReadonlyMap<K, V>, b: ReadonlyMap<K, V>): boolean => a.size === b.size && [...a].every(([key, value]) => b.get(key) === value);
