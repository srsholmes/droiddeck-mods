// Where the doors go on a small map of the place.
export interface Point {
  x: number;
  y: number;
}
export interface Places {
  doors: Point[];
  me?: Point;
}

const ROUNDS = 200;
const between = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/**
 * Fits the doors into a box, keeping the shape of the place, and pushes doors apart that are closer than `gap`.
 * The points it returns are centres, at least `margin` from the edge. Undefined when a place is unknown.
 */
export function layout(
  doors: readonly Partial<Point>[],
  me: Point | undefined,
  { width, height, margin, gap }: { width: number; height: number; margin: number; gap: number },
): Places | undefined {
  const at = doors.flatMap(({ x, y }) => (x !== undefined && y !== undefined ? [{ x, y }] : []));
  if (at.length !== doors.length || at.length < 2) return undefined;
  const [left, right] = [Math.min(...at.map((p) => p.x)), Math.max(...at.map((p) => p.x))];
  const [top, bottom] = [Math.min(...at.map((p) => p.y)), Math.max(...at.map((p) => p.y))];
  if (right === left && bottom === top) return undefined;
  const scale = Math.min((width - 2 * margin) / (right - left || 1e-9), (height - 2 * margin) / (bottom - top || 1e-9));
  const place = (p: Point): Point => ({
    x: between(width / 2 + (p.x - (left + right) / 2) * scale, margin, width - margin),
    y: between(height / 2 + (p.y - (top + bottom) / 2) * scale, margin, height - margin),
  });
  const out = at.map(place);
  for (let round = 0, moved = true; moved && round < ROUNDS; round++) {
    moved = false;
    for (let i = 0; i < out.length; i++)
      for (let j = i + 1; j < out.length; j++) {
        const [a, b] = [out[i]!, out[j]!];
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const far = Math.hypot(dx, dy);
        if (far >= gap - 0.5) continue;
        moved = true;
        const push = (gap - far) / 2;
        const [ux, uy] = far > 0.01 ? [dx / far, dy / far] : [1, 0];
        out[i] = { x: between(a.x - ux * push, margin, width - margin), y: between(a.y - uy * push, margin, height - margin) };
        out[j] = { x: between(b.x + ux * push, margin, width - margin), y: between(b.y + uy * push, margin, height - margin) };
      }
  }
  return { doors: out, me: me && place(me) };
}
